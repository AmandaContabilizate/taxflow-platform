"use server";

import { ApiError, fetchGet } from "@/lib/api";
import { API_ROUTES } from "@/lib/api/apiRoutes";
import { type Result, err, ok } from "@/lib/common";
import type { PendingChoice, RegularizationModesError } from "../types";

/**
 * Seguimiento: ventas con regularizaciones en espera cuyo cliente aún no eligió cómo presentarlas. No se ejecutan
 * hasta que decida; SAC no puede elegir por él.
 */
export async function getPendingRegularizationChoices(
  rfc: string,
): Promise<Result<PendingChoice[], RegularizationModesError>> {
  try {
    const data = await fetchGet<PendingChoice[]>(
      API_ROUTES.REGULARIZATION_MODES.PENDING_CHOICES(rfc.trim() || undefined),
      "regularization_modes",
    );
    return ok(data);
  } catch (e) {
    if (e instanceof ApiError) {
      return err({ statusCode: e.status, message: e.message, code: e.errorCode });
    }
    console.error("[getPendingRegularizationChoices] Error:", e);
    return err({ statusCode: 500, message: "No pudimos cargar las elecciones pendientes de los clientes." });
  }
}
