"use server";

import { ApiError, fetchPostPublic } from "@/lib/api";
import { API_ROUTES } from "@/lib/api/apiRoutes";
import { type Result, err, ok } from "@/lib/common";
import { clientIpHeader } from "../lib/clientIpHeader";
import type { PartnerSignupError } from "../types";

/** Alta de aliado: reenvía los 6 dígitos (uno por minuto). POST api/partnership-signup/resend (anónimo). */
export async function resendPartnershipSignupCode(input: { code: string; email: string }): Promise<Result<string, PartnerSignupError>> {
  try {
    const res = await fetchPostPublic<{ maskedEmail?: string }>(
      API_ROUTES.PARTNERSHIP_SIGNUP.RESEND,
      { code: input.code, email: input.email.trim() },
      "partnership_signup",
      { headers: await clientIpHeader() },
    );
    return ok(res?.maskedEmail ?? input.email.trim());
  } catch (e) {
    if (e instanceof ApiError) return err({ statusCode: e.status, errorCode: e.errorCode, message: e.message });
    console.error("[resendPartnershipSignupCode] Error:", e instanceof Error ? e.message : String(e));
    return err({ statusCode: 500, message: "No pudimos reenviar el código. Intenta de nuevo." });
  }
}
