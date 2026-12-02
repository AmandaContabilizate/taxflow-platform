"use server";

import { ApiError, fetchPost } from "@/lib/api";
import { API_ROUTES } from "@/lib/api/apiRoutes";
import { type Result, err, ok } from "@/lib/common";
import { type RedeemRegimeCancellationInput, redeemRegimeCancellationSchema } from "../schemas/redeem.schema";
import type { RedeemRegimeCancellationResult, RegimeCancellationsError } from "../types";

/**
 * Canjea una declaración cancelada por baja de régimen. Una sola vez: el segundo intento responde 409
 * REGIME_CANCELLATION_ALREADY_REDEEMED. El reembolso (tipo 1) solo se registra; el refund va por Stripe.
 */
export async function redeemRegimeCancellation(
  input: RedeemRegimeCancellationInput,
): Promise<Result<RedeemRegimeCancellationResult, RegimeCancellationsError>> {
  const parsed = redeemRegimeCancellationSchema.safeParse(input);
  if (!parsed.success) {
    return err({
      statusCode: 400,
      message: parsed.error.issues[0]?.message ?? "Parámetros inválidos.",
      code: "INVALID_REQUEST",
    });
  }

  const { declarationId, ...body } = parsed.data;
  try {
    const data = await fetchPost<RedeemRegimeCancellationResult>(
      API_ROUTES.REGIME_CANCELLATIONS.REDEEM(declarationId),
      {
        redemptionTypeId: body.redemptionTypeId,
        taxRegimeId: body.taxRegimeId ?? null,
        fiscalYear: body.fiscalYear ?? null,
        month: body.month ?? null,
        targetDeclarationId: body.targetDeclarationId ?? null,
        refundAmount: body.refundAmount ?? null,
        externalReference: body.externalReference?.trim() || null,
        note: body.note?.trim() || null,
      },
      "regime_cancellations",
    );
    return ok(data);
  } catch (e) {
    if (e instanceof ApiError) {
      return err({ statusCode: e.status, message: e.message, code: e.errorCode });
    }
    console.error("[redeemRegimeCancellation] Error:", e);
    return err({ statusCode: 500, message: "No pudimos registrar el canje." });
  }
}
