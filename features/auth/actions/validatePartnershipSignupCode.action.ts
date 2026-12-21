"use server";

import { ApiError, fetchPostPublic } from "@/lib/api";
import { API_ROUTES } from "@/lib/api/apiRoutes";
import { type Result, err, ok } from "@/lib/common";
import { clientIpHeader } from "../lib/clientIpHeader";
import type { PartnerSignupCodeInfo, PartnerSignupError } from "../types";

/**
 * Alta de aliado, paso 1: el código existe, está vigente y su empresa activa. No lo consume.
 * POST api/partnership-signup/validate (anónimo; por POST para que el código no quede en logs de URL).
 */
export async function validatePartnershipSignupCode(code: string): Promise<Result<PartnerSignupCodeInfo, PartnerSignupError>> {
  try {
    const res = await fetchPostPublic<{ partnershipName?: string; expiresAt?: string }>(
      API_ROUTES.PARTNERSHIP_SIGNUP.VALIDATE,
      { code },
      "partnership_signup",
      { headers: await clientIpHeader() },
    );
    return ok({ partnershipName: res?.partnershipName ?? "", expiresAt: res?.expiresAt ?? "" });
  } catch (e) {
    if (e instanceof ApiError) return err({ statusCode: e.status, errorCode: e.errorCode, message: e.message });
    console.error("[validatePartnershipSignupCode] Error:", e instanceof Error ? e.message : String(e));
    return err({ statusCode: 500, message: "No pudimos revisar el código. Intenta de nuevo." });
  }
}
