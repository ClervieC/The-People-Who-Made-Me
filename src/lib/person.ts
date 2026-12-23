import { z } from "zod";

export const PersonInput = z.object({
  first_name: z.string().trim().min(1, "a first name is needed").max(100),
  last_name: z.string().trim().max(100).default(""),
  email: z.string().trim().toLowerCase().pipe(z.email("this email doesn't look right").max(254)),
  language: z.enum(["en", "fr"]).default("en"),
});
export type PersonInput = z.infer<typeof PersonInput>;
