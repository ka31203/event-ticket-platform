import { z } from "zod";

const roleKey = z
  .string()
  .trim()
  .min(2)
  .max(40)
  .transform((value) => value.toUpperCase())
  .refine((value) => /^[A-Z][A-Z0-9_]*$/.test(value), "Khoá vai trò chỉ dùng chữ in hoa, số và dấu gạch dưới");

const accountStatus = z.enum(["active", "locked"]);

export const accountCreateSchema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().email().max(254).transform((value) => value.toLowerCase()),
  password: z.string().min(8).max(72),
  phone: z.string().trim().max(30).nullable().optional(),
  city: z.string().trim().max(80).nullable().optional(),
  roleKey: roleKey.optional().default("CUSTOMER"),
  status: accountStatus.optional().default("active"),
}).strict();

const accountUpdateBase = z.object({
  name: z.string().trim().min(2).max(100).optional(),
  phone: z.string().trim().max(30).nullable().optional(),
  city: z.string().trim().max(80).nullable().optional(),
  roleKey: roleKey.optional(),
  status: accountStatus.optional(),
}).strict();

const hasData = (value) => Object.keys(value).length > 0;

export const accountUpdateSchema = accountUpdateBase.refine(hasData, "Không có dữ liệu để cập nhật");

export const roleCreateSchema = z.object({
  key: roleKey,
  name: z.string().trim().min(2).max(80),
  description: z.string().trim().max(500).nullable().optional(),
  permissions: z.array(z.string().trim().min(1).max(80)).max(40).optional().default([]),
}).strict();

const roleUpdateBase = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  description: z.string().trim().max(500).nullable().optional(),
  permissions: z.array(z.string().trim().min(1).max(80)).max(40).optional(),
}).strict();

export const roleUpdateSchema = roleUpdateBase.refine(hasData, "Không có dữ liệu để cập nhật");

export const customerCreateSchema = accountCreateSchema.omit({ roleKey: true });
export const customerUpdateSchema = accountUpdateBase.omit({ roleKey: true }).refine(hasData, "Không có dữ liệu để cập nhật");


const slug = z.string().trim().min(2).max(120).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Slug ch? g?m ch? th??ng, s? v? d?u g?ch ngang");

export const regionCreateSchema = z.object({
  name: z.string().trim().min(2).max(120),
  slug: slug.optional(),
  description: z.string().trim().max(500).nullable().optional(),
}).strict();

export const regionUpdateSchema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  slug: slug.optional(),
  description: z.string().trim().max(500).nullable().optional(),
}).strict().refine(hasData, "Kh?ng c? d? li?u ?? c?p nh?t");

export const eventCreateSchema = z.object({
  title: z.string().trim().min(2).max(200),
  slug: slug.optional(),
  description: z.string().trim().max(5000).optional().default(""),
  imageUrl: z.string().trim().url().nullable().optional(),
  location: z.string().trim().min(1).max(200),
  address: z.string().trim().min(1).max(300),
  organizer: z.string().trim().min(1).max(200).optional().default("SoundPass"),
  startDate: z.string().min(1),
  endDate: z.string().min(1),
  status: z.enum(["DRAFT", "PUBLISHED", "CANCELLED", "COMPLETED"]).optional().default("PUBLISHED"),
  featured: z.boolean().optional().default(false),
  regionId: z.string().min(1),
  categoryId: z.string().min(1),
}).strict();

export const eventUpdateSchema = eventCreateSchema.partial().strict().refine(hasData, "Kh?ng c? d? li?u ?? c?p nh?t");

export const ticketTypeCreateSchema = z.object({
  eventId: z.string().min(1),
  name: z.string().trim().min(1).max(120),
  description: z.string().trim().max(500).nullable().optional(),
  price: z.coerce.number().min(0),
  quantity: z.coerce.number().int().min(0),
  sold: z.coerce.number().int().min(0).optional().default(0),
  status: z.enum(["ACTIVE", "INACTIVE", "SOLD_OUT"]).optional().default("ACTIVE"),
}).strict();

export const ticketTypeUpdateSchema = z.object({
  name: z.string().trim().min(1).max(120).optional(),
  description: z.string().trim().max(500).nullable().optional(),
  price: z.coerce.number().min(0).optional(),
  quantity: z.coerce.number().int().min(0).optional(),
  sold: z.coerce.number().int().min(0).optional(),
  status: z.enum(["ACTIVE", "INACTIVE", "SOLD_OUT"]).optional(),
}).strict().refine(hasData, "Kh?ng c? d? li?u ?? c?p nh?t");
