import { z } from "zod";

export const REASON_MIN = 10;
export const REASON_MAX = 500;

/** Cambio de modo: el motivo es obligatorio (el back lo vuelve a validar y lo guarda en la bitácora). */
export const changeRegularizationModeSchema = z.object({
  saleId: z.number().int().positive(),
  taxRegimeId: z.number().int().positive(),
  mode: z.enum(["Sequential", "AllAtOnce"]),
  reason: z
    .string()
    .trim()
    .min(REASON_MIN, `Escribe el motivo del cambio (mínimo ${REASON_MIN} caracteres).`)
    .max(REASON_MAX, `El motivo no puede pasar de ${REASON_MAX} caracteres.`),
});

export type ChangeRegularizationModeInput = z.infer<typeof changeRegularizationModeSchema>;
