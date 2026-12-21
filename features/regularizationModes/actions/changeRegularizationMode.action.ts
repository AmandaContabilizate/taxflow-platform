"use server";

import { ApiError, fetchPost } from "@/lib/api";
import { API_ROUTES } from "@/lib/api/apiRoutes";
import { type Result, err, ok } from "@/lib/common";
import { type ChangeRegularizationModeInput, changeRegularizationModeSchema } from "../schemas/change.schema";
import type { ModeChangeResult, RegularizationModesError } from "../types";

/**
 * SAC cambia el modo de una venta y régimen (esperar / de golpe) con motivo. 403 = el cambio está apagado en este ambiente;
 * 409 = el cliente todavía no eligió, o ya estaba en ese modo.
 */
export async function changeRegularizationMode(
  input: ChangeRegularizationModeInput,
): Promise<Result<ModeChangeResult, RegularizationModesError>> {
  const parsed = changeRegularizationModeSchema.safeParse(input);
  if (!parsed.success) {
    return err({
      statusCode: 400,
      message: parsed.error.issues[0]?.message ?? "Parámetros inválidos.",
      code: "INVALID_REQUEST",
    });
  }

  const { saleId, taxRegimeId, mode, reason } = parsed.data;
  try {
    const data = await fetchPost<ModeChangeResult>(
      API_ROUTES.REGULARIZATION_MODES.CHANGE(saleId, taxRegimeId),
      { mode, reason },
      "regularization_modes",
    );
    return ok(data);
  } catch (e) {
    if (e instanceof ApiError) {
      return err({ statusCode: e.status, message: e.message, code: e.errorCode });
    }
    console.error("[changeRegularizationMode] Error:", e);
    return err({ statusCode: 500, message: "No pudimos cambiar el modo de regularización." });
  }
}
