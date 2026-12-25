import { z } from "zod";

export const PaginationQuerySchema = z.object({
  page: z
    .string()
    .regex(/^\d{1,6}$/)
    .default("1"),
  limit: z
    .string()
    .regex(/^\d{1,3}$/)
    .default("20"),
});

export const AdminUserListQuerySchema = PaginationQuerySchema.extend({
  q: z.string().trim().max(100).optional(),
  role: z.enum(["CUSTOMER", "STORE_OWNER", "SYSTEM_ADMIN"]).optional(),
  status: z.enum(["active", "suspended"]).optional(),
});

// Audit reasons are free text; bound them so one request cannot store megabytes.
const reason = z.string().trim().min(5).max(500);

export const ToggleSuspensionSchema = z.object({
  is_suspended: z.boolean(),
  reason,
});

export const AdminDeleteSchema = z.object({
  reason,
});

// Making someone an admin, or taking admin rights away, needs the acting admin's own password,
// so a stolen session or an unattended browser cannot hand out or remove admin rights. A reason
// can be given for the audit log but is optional.
export const PromoteAdminSchema = z.object({
  password: z.string().min(1, "Your password is required").max(1024),
  reason: z.string().trim().min(5).max(500).optional(),
});
export const DemoteAdminSchema = PromoteAdminSchema;

export type PromoteAdminInput = z.infer<typeof PromoteAdminSchema>;
export type DemoteAdminInput = z.infer<typeof DemoteAdminSchema>;

export const CreateCategorySchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Name is required")
    .max(100, "Name must be 100 characters or less"),
  iconUrl: z
    .string()
    .trim()
    .url("Icon URL must be http(s)")
    .max(512, "Icon URL is too long")
    .refine((u) => /^https?:\/\//i.test(u), "Icon URL must be http(s)")
    .nullable()
    .optional(),
});

export const CreateSubcategorySchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, "Name is required")
    .max(100, "Name must be 100 characters or less"),
});

export type CreateCategoryInput = z.infer<typeof CreateCategorySchema>;
export type CreateSubcategoryInput = z.infer<typeof CreateSubcategorySchema>;
