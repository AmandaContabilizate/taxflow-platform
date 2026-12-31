import { z } from "zod";

/** `GET taxpayers/sat-password?rfc=` — el RFC es lo único que viaja. */
export const satPasswordSchema = z.object({
  rfc: z
    .string()
    .trim()
    .toUpperCase()
    .regex(/^[A-ZÑ&]{3,4}\d{6}[A-Z\d]{3}$/, "RFC inválido."),
});

/** Comprobación del personal. La contraseña no se recorta: un espacio puede ser parte de ella. */
export const credentialCheckSchema = z.object({
  method: z.enum(["password", "mfa", "email"]),
  value: z.string().min(1).max(200),
});

export type SatPasswordInput = z.input<typeof satPasswordSchema>;
