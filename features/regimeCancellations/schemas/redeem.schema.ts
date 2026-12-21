import { z } from "zod";
import { REDEMPTION_TYPE } from "../types";

export const REDEEM_NOTE_MAX_LENGTH = 1000;
export const REDEEM_REFERENCE_MAX_LENGTH = 200;

/**
 * `POST regime-cancellations/{id}/redeem`. Los campos obligatorios dependen del tipo (el back vuelve a
 * validar): 2/4 régimen + año + mes · 5 declaración a complementar · 1 monto · 3 referencia o nota.
 */
export const redeemRegimeCancellationSchema = z
  .object({
    declarationId: z.number().int().positive(),
    redemptionTypeId: z.number().int().min(1).max(5),
    taxRegimeId: z.number().int().positive().nullish(),
    fiscalYear: z.number().int().min(2000).max(2100).nullish(),
    month: z.number().int().min(1).max(12).nullish(),
    targetDeclarationId: z.number().int().positive().nullish(),
    refundAmount: z.number().positive("El monto del reembolso debe ser mayor a 0.").nullish(),
    externalReference: z
      .string()
      .max(REDEEM_REFERENCE_MAX_LENGTH, `La referencia no puede exceder ${REDEEM_REFERENCE_MAX_LENGTH} caracteres.`)
      .nullish(),
    note: z
      .string()
      .max(REDEEM_NOTE_MAX_LENGTH, `La nota no puede exceder ${REDEEM_NOTE_MAX_LENGTH} caracteres.`)
      .nullish(),
  })
  .superRefine((v, ctx) => {
    const fail = (message: string) => ctx.addIssue({ code: z.ZodIssueCode.custom, message });
    const t = v.redemptionTypeId;
    if ((t === REDEMPTION_TYPE.OTHER_REGIME || t === REDEMPTION_TYPE.REGULARIZATION) && (!v.taxRegimeId || !v.fiscalYear || !v.month)) {
      fail("Elige el régimen y el mes que se entrega.");
    }
    if (t === REDEMPTION_TYPE.COMPLEMENTARY && !v.targetDeclarationId) {
      fail("Elige la presentación que se complementa.");
    }
    if (t === REDEMPTION_TYPE.REFUND && !v.refundAmount) {
      fail("Indica el monto del reembolso.");
    }
    if (t === REDEMPTION_TYPE.EXTRA_PROCEDURE && !v.externalReference?.trim() && !v.note?.trim()) {
      fail("Indica el trámite entregado en la referencia o en la nota.");
    }
  });

export type RedeemRegimeCancellationInput = z.input<typeof redeemRegimeCancellationSchema>;
