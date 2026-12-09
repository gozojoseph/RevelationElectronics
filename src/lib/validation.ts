import { z } from "zod";

export const registerSchema = z.object({
  name: z.string().trim().min(2, "Enter your full name").max(120),
  email: z.string().trim().toLowerCase().email("Enter a valid email address"),
  phone: z
    .string()
    .trim()
    .min(9, "Enter a valid phone number")
    .max(20)
    .regex(/^[0-9+()\s-]+$/, "Phone number has invalid characters"),
  password: z.string().min(8, "Password must be at least 8 characters").max(200),
});

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email("Enter a valid email address"),
  password: z.string().min(1, "Enter your password"),
});

export const bookingSchema = z.object({
  serviceId: z.coerce.number().int().positive(),
  name: z.string().trim().min(2, "Enter your full name").max(120),
  phone: z.string().trim().min(9, "Enter a phone number we can call").max(20),
  email: z.string().trim().email("Enter a valid email address").optional().or(z.literal("")),
  address: z.string().trim().min(10, "Enter the full service address").max(400),
  notes: z.string().trim().max(2000).optional().or(z.literal("")),
  date: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Choose a valid date"),
  time: z.string().regex(/^\d{2}:\d{2}$/, "Choose a time slot"),
  payment: z.enum(["online", "after"]),
});

export const contactSchema = z.object({
  name: z.string().trim().min(2, "Enter your name").max(120),
  email: z.string().trim().email("Enter a valid email address"),
  phone: z.string().trim().max(30).optional().or(z.literal("")),
  subject: z.string().trim().max(160).optional().or(z.literal("")),
  message: z.string().trim().min(10, "Write a short message").max(4000),
});

export const reviewSchema = z.object({
  rating: z.coerce.number().int().min(1, "Choose a rating").max(5),
  title: z.string().trim().max(120).optional().or(z.literal("")),
  body: z.string().trim().min(10, "Write at least a sentence").max(2000),
});

export const messageSchema = z.object({
  body: z.string().trim().min(1, "Write a message").max(2000),
});

export const addressSchema = z.object({
  label: z.string().trim().min(1, "Give this address a name").max(60),
  recipient: z.string().trim().min(2, "Enter the recipient name").max(120),
  phone: z.string().trim().min(9, "Enter a phone number").max(20),
  address: z.string().trim().min(10, "Enter the full address").max(400),
  city: z.string().trim().max(80).optional().or(z.literal("")),
  region: z.string().trim().max(80).optional().or(z.literal("")),
});

export const checkoutSchema = z.object({
  name: z.string().trim().min(2, "Enter your full name").max(120),
  email: z.string().trim().email("Enter a valid email address"),
  phone: z.string().trim().min(9, "Enter a phone number").max(20),
  fulfilment: z.enum(["delivery", "collection"]),
  addressId: z.coerce.number().int().optional(),
  deliveryAddress: z.string().trim().max(400).optional().or(z.literal("")),
  deliveryLocationId: z.coerce.number().int().optional(),
  collectionLocationId: z.coerce.number().int().optional(),
  instructions: z.string().trim().max(500).optional().or(z.literal("")),
});

export function fieldErrors(error: z.ZodError): string {
  return error.issues[0]?.message ?? "Please check the form and try again.";
}

export function formObject(formData: FormData): Record<string, string> {
  const obj: Record<string, string> = {};
  for (const [key, value] of formData.entries()) {
    if (typeof value === "string") obj[key] = value;
  }
  return obj;
}
