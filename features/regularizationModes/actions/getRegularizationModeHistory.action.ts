"use server";

import { ApiError, fetchGet } from "@/lib/api";
import { API_ROUTES } from "@/lib/api/apiRoutes";
import { type Result, err, ok } from "@/lib/common";
import type { ModeHistory, RegularizationModesError } from "../types";

/** Historial de cambios de una venta y régimen, con el modo que eligió originalmente el contribuyente. */
export async function getRegularizationModeHistory(
  saleId: number,
  taxRegimeId: number,
): Promise<Result<ModeHistory, RegularizationModesError>> {
  try {
    const data = await fetchGet<ModeHistory>(
      API_ROUTES.REGULARIZATION_MODES.HISTORY(saleId, taxRegimeId),
      "regularization_modes",
    );
    return ok(data);
  } catch (e) {
    if (e instanceof ApiError) {
      return err({ statusCode: e.status, message: e.message, code: e.errorCode });
    }
    console.error("[getRegularizationModeHistory] Error:", e);
    return err({ statusCode: 500, message: "No pudimos cargar el historial de cambios." });
  }
}
