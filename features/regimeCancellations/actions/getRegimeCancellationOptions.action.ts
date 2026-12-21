"use server";

import { ApiError, fetchGet } from "@/lib/api";
import { API_ROUTES } from "@/lib/api/apiRoutes";
import { type Result, err, ok } from "@/lib/common";
import type { RegimeCancellationOptions, RegimeCancellationsError } from "../types";

/** Opciones de canje válidas hoy para una declaración cancelada (las calcula el back con las reglas del POST). */
export async function getRegimeCancellationOptions(
  declarationId: number,
): Promise<Result<RegimeCancellationOptions, RegimeCancellationsError>> {
  try {
    const data = await fetchGet<RegimeCancellationOptions>(
      API_ROUTES.REGIME_CANCELLATIONS.OPTIONS(declarationId),
      "regime_cancellations",
    );
    return ok(data);
  } catch (e) {
    if (e instanceof ApiError) {
      return err({ statusCode: e.status, message: e.message, code: e.errorCode });
    }
    console.error("[getRegimeCancellationOptions] Error:", e);
    return err({ statusCode: 500, message: "No pudimos calcular las opciones de canje." });
  }
}
