import { z } from "zod";

const JOB_STATUSES = /** @type {const} */ ([
  "Applied",
  "Interview",
  "Offer",
  "Rejected",
  "Withdrawn",
]);

const optionalString = z.string().trim().optional().or(z.literal(""));

const optionalNumber = z
  .union([z.number(), z.string()])
  .optional()
  .transform((val) => {
    if (val === "" || val === undefined || val === null) return undefined;
    const num = Number(val);
    return Number.isFinite(num) ? num : NaN;
  })
  .refine((val) => val === undefined || (Number.isInteger(val) && val >= 0), {
    message: "Must be a non-negative whole number",
  });

export const jobSchema = z
  .object({
    company: z.string().trim().min(2, "Company must be at least 2 characters").max(191),
    role: z.string().trim().min(2, "Role must be at least 2 characters").max(191),
    status: z.enum(JOB_STATUSES).default("Applied"),
    notes: z.string().max(5000, "Notes cannot exceed 5000 characters").optional().or(z.literal("")),
    salary_min: optionalNumber,
    salary_max: optionalNumber,
    location: optionalString,
    source_url: z
      .string()
      .trim()
      .optional()
      .or(z.literal(""))
      .refine((v) => !v || /^https?:\/\//i.test(v), {
        message: "Must be a valid http(s) URL",
      }),
    contact_name: optionalString,
    contact_email: z
      .string()
      .trim()
      .optional()
      .or(z.literal(""))
      .refine((v) => !v || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v), {
        message: "Must be a valid email address",
      }),
    applied_at: optionalString,
    interview_at: optionalString,
  })
  .refine(
    (data) =>
      data.salary_min === undefined ||
      data.salary_max === undefined ||
      data.salary_max >= data.salary_min,
    {
      message: "Max salary must be greater than or equal to min salary",
      path: ["salary_max"],
    }
  );

export const userUpdateSchema = z.object({
  name: z.string().trim().min(2, "Name must be at least 2 characters").max(100),
  email: z.string().trim().email("Enter a valid email address").max(191),
  role_id: z.string().optional().or(z.literal("")),
  phone: z.string().trim().max(30, "Phone cannot exceed 30 characters").optional().or(z.literal("")),
  is_active: z.boolean().default(true),
});
