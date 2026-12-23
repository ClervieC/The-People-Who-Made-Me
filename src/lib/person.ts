import { z } from "zod";

export const PersonInput = z.object({
  first_name: z.string().trim().min(1, "a first name is needed").max(100),
  last_name: z.string().trim().max(100).default(""),
  /** Empty until they open their link, for people invited by WhatsApp or SMS. */
  email: z.string().trim().toLowerCase().max(254).nullable().default(null).transform((v) => v || null)
    .refine((v) => v === null || z.email().safeParse(v).success, "this email doesn't look right"),
  language: z.enum(["en", "fr"]).default("en"),
});
export type PersonInput = z.infer<typeof PersonInput>;
