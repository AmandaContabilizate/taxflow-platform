"use server";

import { ApiError, fetchGet } from "@/lib/api";
import { API_ROUTES } from "@/lib/api/apiRoutes";
import { type Result, err, ok } from "@/lib/common";
import type { PartnersError, PartnershipSignupCode } from "../types";

/**
 * Códigos de alta generados para una empresa (los últimos 100). GET api/partnership-signup-codes (Identity),
 * claim GerenciaComercial.CreatePartnershipSignupCode. 403 = sin permiso; 404 = función apagada en el ambiente
 * (PartnershipSignupCodes:Enabled=false): la tarjeta se oculta en ambos casos.
 */
export async function getPartnershipSignupCodes(
  partnershipId: number,
): Promise<Result<PartnershipSignupCode[], PartnersError>> {
  try {
    const res = await fetchGet<{ codes?: PartnershipSignupCode[] }>(
      API_ROUTES.PARTNERSHIP_SIGNUP_CODES.LIST(partnershipId),
      "partnership_signup_codes",
    );
    return ok(res?.codes ?? []);
  } catch (e) {
    if (e instanceof ApiError) return err({ statusCode: e.status, message: e.message });
    console.error("[getPartnershipSignupCodes] Error:", e instanceof Error ? e.message : String(e));
    return err({ statusCode: 500, message: "No pudimos leer los códigos de alta." });
  }
}
