import { z } from "zod";

/** The settings the api needs at start-up, read from environment variables and checked before it starts. */
export const settingsSchema = z.object({
  PORT: z.coerce.number().int().min(1).max(65535).default(3000),
});

/** The checked settings, as the rest of the api sees them. */
export type Settings = z.infer<typeof settingsSchema>;
