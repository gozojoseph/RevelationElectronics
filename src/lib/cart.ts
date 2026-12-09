import "server-only";
import { cookies } from "next/headers";
import { randomBytes } from "node:crypto";
import { getDb } from "./db";
import { productPriceCents } from "./money";
import { getCurrentUser } from "./auth";

const CART_COOKIE = "rev_cart";

export type CartLine = {
  itemId: number;
  productId: number;
  name: string;
  slug: string;
  sku: string;
  image: string | null;
  price: number;
  listPrice: number;
  quantity: number;
  stock: number;
  lineTotal: number;
  deliveryAvailable: number;
  collectionAvailable: number;
};

export type Cart = {
  id: string | null;
  lines: CartLine[];
  subtotal: number;
  discount: number;
  count: number;
};

const EMPTY: Cart = { id: null, lines: [], subtotal: 0, discount: 0, count: 0 };

async function findOrCreateCartId(create: boolean): Promise<string | null> {
  const db = getDb();
  const jar = await cookies();
  const user = await getCurrentUser();
  const cookieId = jar.get(CART_COOKIE)?.value;

  if (user) {
    const userCart = db.prepare("SELECT id FROM carts WHERE user_id = ? ORDER BY updated_at DESC LIMIT 1").get(user.id) as
      | { id: string }
      | undefined;
    if (userCart) {
      if (cookieId && cookieId !== userCart.id) {
        const guest = db.prepare("SELECT id FROM carts WHERE id = ? AND user_id IS NULL").get(cookieId) as
          | { id: string }
          | undefined;
        if (guest) {
          // Merge guest cart into the customer cart, then remove the guest cart.
          const items = db.prepare("SELECT product_id, quantity FROM cart_items WHERE cart_id = ?").all(cookieId) as Array<{
            product_id: number;
            quantity: number;
          }>;
          const upsert = db.prepare(
            `INSERT INTO cart_items (cart_id, product_id, quantity) VALUES (?, ?, ?)
             ON CONFLICT(cart_id, product_id) DO UPDATE SET quantity = quantity + excluded.quantity`
          );
          for (const item of items) upsert.run(userCart.id, item.product_id, item.quantity);
          db.prepare("DELETE FROM carts WHERE id = ?").run(cookieId);
        }
      }
      return userCart.id;
    }
    if (cookieId) {
      const guest = db.prepare("SELECT id FROM carts WHERE id = ? AND user_id IS NULL").get(cookieId) as
        | { id: string }
        | undefined;
      if (guest) {
        db.prepare("UPDATE carts SET user_id = ? WHERE id = ?").run(user.id, guest.id);
        return guest.id;
      }
    }
    if (!create) return null;
    const id = randomBytes(16).toString("hex");
    db.prepare("INSERT INTO carts (id, user_id) VALUES (?, ?)").run(id, user.id);
    jar.set(CART_COOKIE, id, { httpOnly: true, sameSite: "lax", path: "/", maxAge: 60 * 60 * 24 * 30 });
    return id;
  }

  if (cookieId) {
    const cart = db.prepare("SELECT id FROM carts WHERE id = ?").get(cookieId) as { id: string } | undefined;
    if (cart) return cart.id;
  }
  if (!create) return null;
  const id = randomBytes(16).toString("hex");
  db.prepare("INSERT INTO carts (id) VALUES (?)").run(id);
  jar.set(CART_COOKIE, id, { httpOnly: true, sameSite: "lax", path: "/", maxAge: 60 * 60 * 24 * 30 });
  return id;
}

export async function getCart(): Promise<Cart> {
  const id = await findOrCreateCartId(false);
  if (!id) return EMPTY;
  const rows = getDb()
    .prepare(
      `SELECT ci.id AS itemId, p.id AS productId, p.name, p.slug, p.sku, p.image_url AS image,
              p.price_pesewas AS listPrice, p.discount_pesewas AS discount, ci.quantity, p.stock,
              p.delivery_available AS deliveryAvailable, p.collection_available AS collectionAvailable
       FROM cart_items ci JOIN products p ON p.id = ci.product_id
       WHERE ci.cart_id = ? AND p.active = 1 AND p.deleted_at IS NULL
       ORDER BY ci.id`
    )
    .all(id) as Array<{
    itemId: number;
    productId: number;
    name: string;
    slug: string;
    sku: string;
    image: string | null;
    listPrice: number;
    discount: number;
    quantity: number;
    stock: number;
    deliveryAvailable: number;
    collectionAvailable: number;
  }>;

  const lines: CartLine[] = rows.map((r) => {
    const price = productPriceCents({ price_pesewas: r.listPrice, discount_pesewas: r.discount });
    return {
      itemId: r.itemId,
      productId: r.productId,
      name: r.name,
      slug: r.slug,
      sku: r.sku,
      image: r.image,
      price,
      listPrice: r.listPrice,
      quantity: r.quantity,
      stock: r.stock,
      lineTotal: price * r.quantity,
      deliveryAvailable: r.deliveryAvailable,
      collectionAvailable: r.collectionAvailable,
    };
  });
  const subtotal = lines.reduce((sum, l) => sum + l.lineTotal, 0);
  const discount = lines.reduce((sum, l) => sum + (l.listPrice - l.price) * l.quantity, 0);
  return { id, lines, subtotal, discount, count: lines.reduce((n, l) => n + l.quantity, 0) };
}

export async function addToCart(productId: number, quantity: number): Promise<string | null> {
  const db = getDb();
  const product = db
    .prepare("SELECT id, stock, active, deleted_at FROM products WHERE id = ?")
    .get(productId) as { id: number; stock: number; active: number; deleted_at: string | null } | undefined;
  if (!product || product.active !== 1 || product.deleted_at) return "This product is not available.";
  if (product.stock <= 0) return "This product is out of stock.";
  const cartId = await findOrCreateCartId(true);
  if (!cartId) return "Could not open a cart. Please try again.";
  const qty = Math.max(1, Math.min(Math.floor(quantity) || 1, product.stock, 20));
  db.prepare(
    `INSERT INTO cart_items (cart_id, product_id, quantity) VALUES (?, ?, ?)
     ON CONFLICT(cart_id, product_id) DO UPDATE SET quantity = MIN(quantity + excluded.quantity, ?)`
  ).run(cartId, product.id, qty, product.stock);
  db.prepare("UPDATE carts SET updated_at = datetime('now') WHERE id = ?").run(cartId);
  return null;
}

export async function setCartQuantity(itemId: number, quantity: number) {
  const cartId = await findOrCreateCartId(false);
  if (!cartId) return;
  const db = getDb();
  if (quantity <= 0) {
    db.prepare("DELETE FROM cart_items WHERE id = ? AND cart_id = ?").run(itemId, cartId);
    return;
  }
  const row = db
    .prepare(
      "SELECT ci.id, p.stock FROM cart_items ci JOIN products p ON p.id = ci.product_id WHERE ci.id = ? AND ci.cart_id = ?"
    )
    .get(itemId, cartId) as { id: number; stock: number } | undefined;
  if (!row) return;
  db.prepare("UPDATE cart_items SET quantity = ? WHERE id = ?").run(Math.min(quantity, Math.max(1, row.stock), 20), itemId);
}

export async function removeCartItem(itemId: number) {
  const cartId = await findOrCreateCartId(false);
  if (!cartId) return;
  getDb().prepare("DELETE FROM cart_items WHERE id = ? AND cart_id = ?").run(itemId, cartId);
}

export async function clearCart(cartId: string) {
  getDb().prepare("DELETE FROM cart_items WHERE cart_id = ?").run(cartId);
}

export async function cartCount(): Promise<number> {
  const cart = await getCart();
  return cart.count;
}
