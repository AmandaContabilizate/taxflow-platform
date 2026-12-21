"use server";

import { ApiError, fetchPost } from "@/lib/api";
import { API_ROUTES } from "@/lib/api/apiRoutes";
import { type Result, err, ok } from "@/lib/common";
import type { PartnersError } from "../types";

/** Revoca un código de alta que no se ha canjeado. POST api/partnership-signup-codes/{id}/revoke (Identity). */
export async function revokePartnershipSignupCode(id: number): Promise<Result<true, PartnersError>> {
  try {
    await fetchPost<unknown>(API_ROUTES.PARTNERSHIP_SIGNUP_CODES.REVOKE(id), undefined, "partnership_signup_codes");
    return ok(true);
  } catch (e) {
    if (e instanceof ApiError) return err({ statusCode: e.status, message: e.message });
    console.error("[revokePartnershipSignupCode] Error:", e instanceof Error ? e.message : String(e));
    return err({ statusCode: 500, message: "No se pudo revocar el código." });
  }
}
