"use server";

import { ApiError, fetchPostMultipart } from "@/lib/api";
import { API_ROUTES } from "@/lib/api/apiRoutes";
import { problemDetailMessage } from "@/lib/api/problemDetail";
import { type Result, err, ok } from "@/lib/common";
import type { AnnualDeclarationsError, PresentAnnualResult } from "../types";

/** Sube el acuse PDF (`file`, `notes` opcional) y marca la anual como presentada. */
export async function presentAnnualDeclaration(
  procedureId: number,
  formData: FormData,
): Promise<Result<PresentAnnualResult, AnnualDeclarationsError>> {
  try {
    const data = await fetchPostMultipart<PresentAnnualResult>(
      API_ROUTES.ANNUAL_DECLARATIONS.DOCUMENT(procedureId),
      formData,
      "annual_declarations",
    );
    return ok(data);
  } catch (e) {
    if (e instanceof ApiError) {
      return err({ statusCode: e.status, message: problemDetailMessage(e) });
    }
    console.error("[presentAnnualDeclaration] Error:", e);
    return err({
      statusCode: 500,
      message: "No se pudo subir el documento. Intenta nuevamente.",
    });
  }
}
