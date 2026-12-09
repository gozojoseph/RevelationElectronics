"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { getDb, slugify } from "@/lib/db";
import { audit, requireAdmin } from "@/lib/auth";
import { formatMoney, toPesewas } from "@/lib/money";
import type { ActionState } from "@/lib/action-state";

function str(formData: FormData, key: string): string {
  return String(formData.get(key) ?? "").trim();
}

function uniqueSlug(table: "services" | "products", base: string, id: number): string {
  const db = getDb();
  let slug = slugify(base) || `item-${Date.now()}`;
  let attempt = 1;
  while (true) {
    const row = db.prepare(`SELECT id FROM ${table} WHERE slug = ?`).get(slug) as { id: number } | undefined;
    if (!row || row.id === id) return slug;
    attempt += 1;
    slug = `${slugify(base)}-${attempt}`;
  }
}

/* ------------------------------------------------------------------ services */

export async function saveServiceAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const admin = await requireAdmin();
  const id = Number(formData.get("id") || 0);
  const name = str(formData, "name");
  const summary = str(formData, "summary");
  const description = str(formData, "description");
  const categoryId = Number(formData.get("categoryId") || 0) || null;
  const pricingType = str(formData, "pricingType");
  const price = toPesewas(str(formData, "price"));
  const duration = Number(formData.get("duration") || 120);
  const serviceArea = str(formData, "serviceArea");
  const imageUrl = str(formData, "imageUrl");

  if (name.length < 3) return { error: "Enter the service name." };
  if (!["fixed", "from", "quote"].includes(pricingType)) return { error: "Choose a pricing type." };
  if (pricingType !== "quote" && price <= 0) return { error: "Enter a price, or choose request a quote." };
  if (imageUrl && !imageUrl.startsWith("/") && !imageUrl.startsWith("https://")) {
    return { error: "The image must be a site path like /images/x.jpg or an https link." };
  }
  if (!formData.get("allowOnline") && !formData.get("allowAfter")) {
    return { error: "Allow at least one payment option." };
  }

  const db = getDb();
  const existing = id
    ? (db.prepare("SELECT slug FROM services WHERE id = ?").get(id) as { slug: string } | undefined)
    : undefined;
  const slug = uniqueSlug("services", existing?.slug ?? name, id);

  if (id) {
    db.prepare(
      `UPDATE services SET category_id = ?, name = ?, slug = ?, summary = ?, description = ?, image_url = ?,
        price_pesewas = ?, pricing_type = ?, duration_minutes = ?, service_area = ?, allow_online_payment = ?,
        allow_pay_after = ?, featured = ?, active = ? WHERE id = ?`
    ).run(
      categoryId,
      name,
      slug,
      summary,
      description,
      imageUrl || null,
      price,
      pricingType,
      Math.max(30, duration),
      serviceArea || null,
      formData.get("allowOnline") ? 1 : 0,
      formData.get("allowAfter") ? 1 : 0,
      formData.get("featured") ? 1 : 0,
      formData.get("active") ? 1 : 0,
      id
    );
    audit(admin.id, "service.update", "service", id, name);
  } else {
    const info = db
      .prepare(
        `INSERT INTO services (category_id, name, slug, summary, description, image_url, price_pesewas, pricing_type,
          duration_minutes, service_area, allow_online_payment, allow_pay_after, featured, active)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        categoryId,
        name,
        slug,
        summary,
        description,
        imageUrl || null,
        price,
        pricingType,
        Math.max(30, duration),
        serviceArea || null,
        formData.get("allowOnline") ? 1 : 0,
        formData.get("allowAfter") ? 1 : 0,
        formData.get("featured") ? 1 : 0,
        formData.get("active") ? 1 : 0
      );
    audit(admin.id, "service.create", "service", Number(info.lastInsertRowid), name);
  }
  revalidatePath("/admin/services");
  revalidatePath("/services");
  revalidatePath("/");
  return { success: "Service saved." };
}

export async function toggleServiceAction(formData: FormData) {
  const admin = await requireAdmin();
  const id = Number(formData.get("id"));
  const db = getDb();
  const row = db.prepare("SELECT active FROM services WHERE id = ?").get(id) as { active: number } | undefined;
  if (row) db.prepare("UPDATE services SET active = ? WHERE id = ?").run(row.active ? 0 : 1, id);
  audit(admin.id, "service.toggle", "service", id);
  revalidatePath("/admin/services");
  revalidatePath("/services");
  redirect("/admin/services");
}

export async function deleteServiceAction(formData: FormData) {
  const admin = await requireAdmin();
  const id = Number(formData.get("id"));
  getDb().prepare("UPDATE services SET deleted_at = datetime('now'), active = 0 WHERE id = ?").run(id);
  audit(admin.id, "service.delete", "service", id);
  revalidatePath("/admin/services");
  revalidatePath("/services");
  redirect("/admin/services");
}

export async function saveServiceCategoryAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const admin = await requireAdmin();
  const name = str(formData, "name");
  const description = str(formData, "description");
  if (name.length < 3) return { error: "Enter a category name." };
  const db = getDb();
  const slug = slugify(name);
  const exists = db.prepare("SELECT id FROM service_categories WHERE slug = ? OR name = ?").get(slug, name);
  if (exists) return { error: "That category already exists." };
  db.prepare("INSERT INTO service_categories (name, slug, description, icon, sort_order) VALUES (?, ?, ?, 'wrench', 99)").run(
    name,
    slug,
    description || null
  );
  audit(admin.id, "service_category.create", "service_category", null, name);
  revalidatePath("/admin/services");
  revalidatePath("/services");
  return { success: "Category added." };
}

/* ------------------------------------------------------------------ products */

export async function saveProductAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const admin = await requireAdmin();
  const id = Number(formData.get("id") || 0);
  const name = str(formData, "name");
  const sku = str(formData, "sku").toUpperCase();
  const brand = str(formData, "brand");
  const categoryId = Number(formData.get("categoryId") || 0) || null;
  const description = str(formData, "description");
  const specs = str(formData, "specs").replace(/\r?\n/g, "|");
  const price = toPesewas(str(formData, "price"));
  const discount = toPesewas(str(formData, "discount"));
  const stock = Number(formData.get("stock") || 0);
  const lowStock = Number(formData.get("lowStock") || 5);
  const imageUrl = str(formData, "imageUrl");

  if (name.length < 3) return { error: "Enter the product name." };
  if (!/^[A-Z0-9-]{3,40}$/.test(sku)) return { error: "Use a SKU of 3–40 letters, numbers or dashes." };
  if (price <= 0) return { error: "Enter a price in Ghana Cedis." };
  if (discount >= price) return { error: "The discount price must be lower than the normal price." };
  if (!Number.isInteger(stock) || stock < 0) return { error: "Stock must be zero or more." };
  if (imageUrl && !imageUrl.startsWith("/") && !imageUrl.startsWith("https://")) {
    return { error: "The image must be a site path like /images/x.jpg or an https link." };
  }

  const db = getDb();
  const skuOwner = db.prepare("SELECT id FROM products WHERE sku = ?").get(sku) as { id: number } | undefined;
  if (skuOwner && skuOwner.id !== id) return { error: "That SKU is already used by another product." };
  const existing = id ? (db.prepare("SELECT slug FROM products WHERE id = ?").get(id) as { slug: string } | undefined) : undefined;
  const slug = uniqueSlug("products", existing?.slug ?? name, id);

  if (id) {
    const previous = db.prepare("SELECT stock FROM products WHERE id = ?").get(id) as { stock: number } | undefined;
    db.prepare(
      `UPDATE products SET category_id = ?, name = ?, slug = ?, sku = ?, brand = ?, description = ?, specs = ?,
        price_pesewas = ?, discount_pesewas = ?, stock = ?, low_stock_threshold = ?, image_url = ?, featured = ?,
        delivery_available = ?, collection_available = ?, active = ? WHERE id = ?`
    ).run(
      categoryId,
      name,
      slug,
      sku,
      brand || null,
      description,
      specs,
      price,
      discount,
      stock,
      Math.max(0, lowStock),
      imageUrl || null,
      formData.get("featured") ? 1 : 0,
      formData.get("delivery") ? 1 : 0,
      formData.get("collection") ? 1 : 0,
      formData.get("active") ? 1 : 0,
      id
    );
    if (previous && previous.stock !== stock) {
      db.prepare("INSERT INTO inventory_movements (product_id, change, reason, user_id, note) VALUES (?, ?, 'adjustment', ?, ?)").run(
        id,
        stock - previous.stock,
        admin.id,
        "Stock edited in product form"
      );
    }
    audit(admin.id, "product.update", "product", id, name);
  } else {
    const info = db
      .prepare(
        `INSERT INTO products (category_id, name, slug, sku, brand, description, specs, price_pesewas, discount_pesewas,
          stock, low_stock_threshold, image_url, featured, delivery_available, collection_available, active)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        categoryId,
        name,
        slug,
        sku,
        brand || null,
        description,
        specs,
        price,
        discount,
        stock,
        Math.max(0, lowStock),
        imageUrl || null,
        formData.get("featured") ? 1 : 0,
        formData.get("delivery") ? 1 : 0,
        formData.get("collection") ? 1 : 0,
        formData.get("active") ? 1 : 0
      );
    const productId = Number(info.lastInsertRowid);
    db.prepare("INSERT INTO inventory_movements (product_id, change, reason, user_id, note) VALUES (?, ?, 'opening', ?, 'Product created')").run(
      productId,
      stock,
      admin.id
    );
    audit(admin.id, "product.create", "product", productId, name);
  }
  revalidatePath("/admin/products");
  revalidatePath("/shop");
  revalidatePath("/");
  return { success: "Product saved." };
}

export async function toggleProductAction(formData: FormData) {
  const admin = await requireAdmin();
  const id = Number(formData.get("id"));
  const db = getDb();
  const row = db.prepare("SELECT active FROM products WHERE id = ?").get(id) as { active: number } | undefined;
  if (row) db.prepare("UPDATE products SET active = ? WHERE id = ?").run(row.active ? 0 : 1, id);
  audit(admin.id, "product.toggle", "product", id);
  revalidatePath("/admin/products");
  revalidatePath("/shop");
  redirect("/admin/products");
}

export async function deleteProductAction(formData: FormData) {
  const admin = await requireAdmin();
  const id = Number(formData.get("id"));
  getDb().prepare("UPDATE products SET deleted_at = datetime('now'), active = 0 WHERE id = ?").run(id);
  audit(admin.id, "product.delete", "product", id);
  revalidatePath("/admin/products");
  revalidatePath("/shop");
  redirect("/admin/products");
}

export async function adjustStockAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const admin = await requireAdmin();
  const id = Number(formData.get("id"));
  const change = Number(formData.get("change"));
  const note = str(formData, "note");
  if (!Number.isInteger(id)) return { error: "Product not found." };
  if (!Number.isInteger(change) || change === 0) return { error: "Enter a whole number to add or remove." };
  if (!note) return { error: "Write a short reason for the stock change." };
  const db = getDb();
  const product = db.prepare("SELECT stock, name FROM products WHERE id = ?").get(id) as { stock: number; name: string } | undefined;
  if (!product) return { error: "Product not found." };
  const next = product.stock + change;
  if (next < 0) return { error: `That would make stock negative. Current stock is ${product.stock}.` };
  db.prepare("UPDATE products SET stock = ? WHERE id = ?").run(next, id);
  db.prepare("INSERT INTO inventory_movements (product_id, change, reason, user_id, note) VALUES (?, ?, 'adjustment', ?, ?)").run(
    id,
    change,
    admin.id,
    note
  );
  audit(admin.id, "product.stock", "product", id, `${change} → ${next}: ${note}`);
  revalidatePath(`/admin/products/${id}`);
  return { success: `Stock updated to ${next}.` };
}

export async function saveProductCategoryAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const admin = await requireAdmin();
  const name = str(formData, "name");
  if (name.length < 3) return { error: "Enter a category name." };
  const db = getDb();
  const slug = slugify(name);
  const exists = db.prepare("SELECT id FROM product_categories WHERE slug = ? OR name = ?").get(slug, name);
  if (exists) return { error: "That category already exists." };
  db.prepare("INSERT INTO product_categories (name, slug, sort_order) VALUES (?, ?, 99)").run(name, slug);
  audit(admin.id, "product_category.create", "product_category", null, name);
  revalidatePath("/admin/products");
  revalidatePath("/shop");
  return { success: "Category added." };
}

void formatMoney;
