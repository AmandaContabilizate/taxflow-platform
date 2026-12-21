"use server";

import { ApiError, fetchPost } from "@/lib/api";
import { API_ROUTES } from "@/lib/api/apiRoutes";
import { type Result, err, ok } from "@/lib/common";
import type { RegularizationChoiceResult, RegularizationMode } from "../types";

interface RegularizationChoiceError {
  statusCode: number;
  message: string;
  errorCode?: string;
  /** La elección ya existía (es definitiva): el llamador debe refrescar en vez de reintentar. */
  alreadyMade?: boolean;
}

// Mensajes propios: estos errorCode no viven en el catálogo compartido (getErrorMessage).
const ERROR_MESSAGES: Record<string, string> = {
  REGULARIZATION_CHOICE_ALREADY_MADE: "Esta elección ya se había hecho y no se puede cambiar.",
  REGULARIZATION_CHOICE_NOT_APPLICABLE: "Esta compra ya no tiene una elección pendiente.",
  REGULARIZATION_CHOICE_INVALID_MODE: "Elige una de las dos opciones.",
  SALE_NOT_FOUND: "No encontramos esta compra.",
};

/**
 * Registra la elección del modo de presentación de las regularizaciones de una venta y régimen.
 * DEFINITIVA: una segunda elección responde 409 (`alreadyMade`).
 */
export async function registerRegularizationChoice(
  saleId: number,
  taxRegimeId: number,
  mode: RegularizationMode,
): Promise<Result<RegularizationChoiceResult, RegularizationChoiceError>> {
  try {
    const data = await fetchPost<RegularizationChoiceResult>(
      API_ROUTES.SALES.REGULARIZATION_CHOICE,
      { saleId, taxRegimeId, mode },
      "sales_procedures",
    );
    return ok(data);
  } catch (e) {
    if (e instanceof ApiError) {
      const message = (e.errorCode && ERROR_MESSAGES[e.errorCode]) || e.message;
      return err({
        statusCode: e.status,
        message,
        errorCode: e.errorCode,
        alreadyMade: e.status === 409 || e.errorCode === "REGULARIZATION_CHOICE_ALREADY_MADE",
      });
    }
    console.error("[registerRegularizationChoice] Error:", e);
    return err({ statusCode: 500, message: "No pudimos registrar tu elección. Intenta de nuevo." });
  }
}
