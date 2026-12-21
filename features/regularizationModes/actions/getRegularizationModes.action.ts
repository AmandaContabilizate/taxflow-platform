"use server";

import { ApiError, fetchGet } from "@/lib/api";
import { API_ROUTES } from "@/lib/api/apiRoutes";
import { type Result, err, ok } from "@/lib/common";
import type { RegularizationModePage, RegularizationModesError } from "../types";

/** Maestro de SAC: una fila por venta y régimen con elección del cliente; `rfc` filtra por contenido. */
export async function getRegularizationModes(params: {
  rfc: string;
  mode?: string;
  onlyChanged: boolean;
  page: number;
  pageSize: number;
}): Promise<Result<RegularizationModePage, RegularizationModesError>> {
  try {
    const data = await fetchGet<RegularizationModePage>(
      API_ROUTES.REGULARIZATION_MODES.LIST({
        rfc: params.rfc.trim() || undefined,
        mode: params.mode || undefined,
        onlyChanged: params.onlyChanged,
        page: params.page,
        pageSize: params.pageSize,
      }),
      "regularization_modes",
    );
    return ok(data);
  } catch (e) {
    if (e instanceof ApiError) {
      return err({ statusCode: e.status, message: e.message, code: e.errorCode });
    }
    console.error("[getRegularizationModes] Error:", e);
    return err({ statusCode: 500, message: "No pudimos cargar el modo de regularización." });
  }
}
