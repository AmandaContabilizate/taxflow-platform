"use server";

import { ApiError, fetchGet } from "@/lib/api";
import { API_ROUTES } from "@/lib/api/apiRoutes";
import { type Result, err, ok } from "@/lib/common";
import type { ModeChangeImpact, RegularizationModeName, RegularizationModesError } from "../types";

/** Vista previa del cambio (no escribe): cuántos meses se frenan, se sueltan o no se pueden tocar. */
export async function previewRegularizationModeChange(
  saleId: number,
  taxRegimeId: number,
  mode: RegularizationModeName,
): Promise<Result<ModeChangeImpact, RegularizationModesError>> {
  try {
    const data = await fetchGet<ModeChangeImpact>(
      API_ROUTES.REGULARIZATION_MODES.PREVIEW(saleId, taxRegimeId, mode),
      "regularization_modes",
    );
    return ok(data);
  } catch (e) {
    if (e instanceof ApiError) {
      return err({ statusCode: e.status, message: e.message, code: e.errorCode });
    }
    console.error("[previewRegularizationModeChange] Error:", e);
    return err({ statusCode: 500, message: "No pudimos calcular el impacto del cambio." });
  }
}
