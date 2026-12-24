"use server";

import { ApiError, fetchPost } from "@/lib/api";
import { API_ROUTES } from "@/lib/api/apiRoutes";
import { type Result, err, ok } from "@/lib/common";

interface CreateTaxpayerWithoutSatResponse {
  taxpayerPublicId: string;
  rfc: string;
}

export interface CreateTaxpayerWithoutSatError {
  statusCode: number;
  errorCode?: string;
  message: string;
}

/**
 * Registra solo el RFC, sin CIEC, e.firma ni constancia. Sirve para comprar los trámites que se venden sin
 * acceso al SAT (`Plan.sellableWithoutSatAccess`). Para todo lo demás el RFC sigue "sin acceso SAT": las
 * pantallas de operación lo mandan a conectar su SAT, igual que sin RFC.
 */
export async function createTaxpayerWithoutSat(
  rfc: string,
): Promise<Result<{ rfc: string }, CreateTaxpayerWithoutSatError>> {
  try {
    const response = await fetchPost<CreateTaxpayerWithoutSatResponse>(
      API_ROUTES.TAXPAYERS.CREATE_WITHOUT_SAT,
      { rfc },
      "taxpayers",
    );
    return ok({ rfc: response.rfc });
  } catch (e) {
    if (e instanceof ApiError) {
      return err({ statusCode: e.status, errorCode: e.errorCode, message: e.message });
    }
    console.error("[createTaxpayerWithoutSat] Error:", e);
    return err({ statusCode: 500, message: "No pudimos registrar tu RFC. Intenta de nuevo." });
  }
}
