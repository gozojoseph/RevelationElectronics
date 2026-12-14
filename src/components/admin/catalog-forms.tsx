import { ActionForm } from "@/components/action-form";
import { Field, inputClass } from "@/components/ui";
import { saveProductAction, saveServiceAction } from "@/lib/actions/admin-catalog";

type Category = { id: number; name: string };

export function ServiceForm({
  categories,
  service,
}: {
  categories: Category[];
  service?: {
    id: number;
    name: string;
    summary: string | null;
    description: string | null;
    category_id: number | null;
    price_pesewas: number;
    pricing_type: string;
    duration_minutes: number;
    service_area: string | null;
    image_url: string | null;
    allow_online_payment: number;
    allow_pay_after: number;
    featured: number;
    active: number;
  };
}) {
  return (
    <ActionForm action={saveServiceAction} submitLabel={service ? "Save service" : "Create service"}>
      {service ? <input type="hidden" name="id" value={service.id} /> : null}
      <Field label="Service name" htmlFor="name">
        <input id="name" name="name" defaultValue={service?.name ?? ""} required className={inputClass} />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Category" htmlFor="categoryId">
          <select id="categoryId" name="categoryId" defaultValue={service?.category_id ?? ""} className={inputClass}>
            <option value="">No category</option>
            {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </Field>
        <Field label="Pricing type" htmlFor="pricingType">
          <select id="pricingType" name="pricingType" defaultValue={service?.pricing_type ?? "from"} className={inputClass}>
            <option value="from">Starting price (from)</option>
            <option value="fixed">Fixed price</option>
            <option value="quote">Request a quote</option>
          </select>
        </Field>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Price in GHS" htmlFor="price" hint="Leave 0 for quote-only services.">
          <input id="price" name="price" inputMode="decimal" defaultValue={service ? (service.price_pesewas / 100).toFixed(2) : "0.00"} className={inputClass} />
        </Field>
        <Field label="Duration in minutes" htmlFor="duration">
          <input id="duration" name="duration" type="number" min={30} step={15} defaultValue={service?.duration_minutes ?? 120} className={inputClass} />
        </Field>
      </div>
      <Field label="Short summary" htmlFor="summary">
        <input id="summary" name="summary" defaultValue={service?.summary ?? ""} maxLength={200} className={inputClass} />
      </Field>
      <Field label="Full description" htmlFor="description">
        <textarea id="description" name="description" rows={6} defaultValue={service?.description ?? ""} className={inputClass} />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Cover image path or URL" htmlFor="imageUrl" hint="e.g. /images/service.jpg or https://…">
          <input id="imageUrl" name="imageUrl" defaultValue={service?.image_url ?? ""} className={inputClass} />
        </Field>
        <Field label="Service area" htmlFor="serviceArea">
          <input id="serviceArea" name="serviceArea" defaultValue={service?.service_area ?? ""} placeholder="e.g. Accra or Takoradi" className={inputClass} />
        </Field>
      </div>
      <fieldset className="rounded-lg border border-navy-100 p-3">
        <legend className="px-1 text-xs font-semibold text-navy-600">Options</legend>
        <div className="grid gap-2 sm:grid-cols-2">
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="allowOnline" defaultChecked={service ? service.allow_online_payment === 1 : true} /> Allow online payment</label>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="allowAfter" defaultChecked={service ? service.allow_pay_after === 1 : true} /> Allow pay after service</label>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="featured" defaultChecked={service ? service.featured === 1 : false} /> Show as featured</label>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="active" defaultChecked={service ? service.active === 1 : true} /> Active (visible on site)</label>
        </div>
      </fieldset>
    </ActionForm>
  );
}

export function ProductForm({
  categories,
  product,
}: {
  categories: Category[];
  product?: {
    id: number;
    name: string;
    sku: string;
    brand: string | null;
    category_id: number | null;
    description: string | null;
    specs: string | null;
    price_pesewas: number;
    discount_pesewas: number;
    stock: number;
    low_stock_threshold: number;
    image_url: string | null;
    featured: number;
    delivery_available: number;
    collection_available: number;
    active: number;
  };
}) {
  return (
    <ActionForm action={saveProductAction} submitLabel={product ? "Save product" : "Create product"}>
      {product ? <input type="hidden" name="id" value={product.id} /> : null}
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Product name" htmlFor="name"><input id="name" name="name" defaultValue={product?.name ?? ""} required className={inputClass} /></Field>
        <Field label="SKU" htmlFor="sku" hint="Unique code, e.g. TV-HIS-43S."><input id="sku" name="sku" defaultValue={product?.sku ?? ""} required className={inputClass} /></Field>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Category" htmlFor="categoryId">
          <select id="categoryId" name="categoryId" defaultValue={product?.category_id ?? ""} className={inputClass}>
            <option value="">No category</option>
            {categories.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </Field>
        <Field label="Brand" htmlFor="brand"><input id="brand" name="brand" defaultValue={product?.brand ?? ""} className={inputClass} /></Field>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Price in GHS" htmlFor="price"><input id="price" name="price" inputMode="decimal" defaultValue={product ? (product.price_pesewas / 100).toFixed(2) : ""} required className={inputClass} /></Field>
        <Field label="Discount price in GHS" htmlFor="discount" hint="0 for no discount."><input id="discount" name="discount" inputMode="decimal" defaultValue={product ? (product.discount_pesewas / 100).toFixed(2) : "0.00"} className={inputClass} /></Field>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Stock quantity" htmlFor="stock"><input id="stock" name="stock" type="number" min={0} defaultValue={product?.stock ?? 0} className={inputClass} /></Field>
        <Field label="Low stock alert level" htmlFor="lowStock"><input id="lowStock" name="lowStock" type="number" min={0} defaultValue={product?.low_stock_threshold ?? 5} className={inputClass} /></Field>
      </div>
      <Field label="Description" htmlFor="description"><textarea id="description" name="description" rows={4} defaultValue={product?.description ?? ""} className={inputClass} /></Field>
      <Field label="Specifications" htmlFor="specs" hint="One per line using a colon: Capacity: 320L">
        <textarea id="specs" name="specs" rows={4} defaultValue={(product?.specs ?? "").split("|").join("\n")} className={inputClass} />
      </Field>
      <Field label="Image path or URL" htmlFor="imageUrl"><input id="imageUrl" name="imageUrl" defaultValue={product?.image_url ?? ""} className={inputClass} /></Field>
      <fieldset className="rounded-lg border border-navy-100 p-3">
        <legend className="px-1 text-xs font-semibold text-navy-600">Options</legend>
        <div className="grid gap-2 sm:grid-cols-2">
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="featured" defaultChecked={product ? product.featured === 1 : false} /> Featured on home page</label>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="delivery" defaultChecked={product ? product.delivery_available === 1 : true} /> Home delivery available</label>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="collection" defaultChecked={product ? product.collection_available === 1 : true} /> Collection available</label>
          <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="active" defaultChecked={product ? product.active === 1 : true} /> Active (visible in shop)</label>
        </div>
      </fieldset>
    </ActionForm>
  );
}
