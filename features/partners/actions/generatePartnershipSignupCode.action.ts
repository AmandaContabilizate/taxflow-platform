"use server";

import { ApiError, fetchPost } from "@/lib/api";
import { API_ROUTES } from "@/lib/api/apiRoutes";
import { type Result, err, ok } from "@/lib/common";
import type { GeneratedPartnershipSignupCode, PartnersError } from "../types";

/**
 * Genera un código de alta (un solo uso) para que el aliado cree su usuario administrador de esa empresa.
 * POST api/partnership-signup-codes (Identity). El código en claro solo viene en esta respuesta: el backend
 * guarda su hash.
 */
export async function generatePartnershipSignupCode(input: {
  partnershipId: number;
  expiresInDays: number;
}): Promise<Result<GeneratedPartnershipSignupCode, PartnersError>> {
  try {
    const res = await fetchPost<GeneratedPartnershipSignupCode>(
      API_ROUTES.PARTNERSHIP_SIGNUP_CODES.GENERATE,
      { partnershipId: input.partnershipId, expiresInDays: input.expiresInDays },
      "partnership_signup_codes",
    );
    if (!res?.code) return err({ statusCode: 500, message: "No se pudo generar el código. Intenta de nuevo." });
    return ok({ id: res.id, code: res.code, expiresAt: res.expiresAt });
  } catch (e) {
    if (e instanceof ApiError) return err({ statusCode: e.status, message: e.message });
    console.error("[generatePartnershipSignupCode] Error:", e instanceof Error ? e.message : String(e));
    return err({ statusCode: 500, message: "No se pudo generar el código. Intenta de nuevo." });
  }
}
