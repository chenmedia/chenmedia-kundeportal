import { z } from "zod";
import { isEmail } from "./content";

/** Skjemaet på forsiden og 404-siden for kunder som ikke finner kundesiden sin. */
export const helpRequestSchema = z.object({
  name: z.string().trim().min(2, "Skriv minst 2 tegn.").max(100, "Maks 100 tegn."),
  email: z.string().trim().refine(isEmail, "Skriv en gyldig e-postadresse, for eksempel navn@firma.no."),
  company: z.string().trim().max(150, "Maks 150 tegn.").default(""),
  message: z.string().trim().max(2000, "Maks 2000 tegn.").default(""),
});
export type HelpRequestInput = z.infer<typeof helpRequestSchema>;

export const HELP_STATUS_LABELS: Record<string, string> = { new: "Ny", handled: "Håndtert" };
export const HELP_STATUSES = Object.keys(HELP_STATUS_LABELS);
