"use server";

import { ApiError, fetchPostPublic } from "@/lib/api";
import { API_ROUTES } from "@/lib/api/apiRoutes";
import { type Result, err, ok } from "@/lib/common";
import { clientIpHeader } from "../lib/clientIpHeader";
import type { PartnerSignupError, PartnerSignupStartInput } from "../types";

/**
 * Alta de aliado, paso 2: valida los datos (la contraseña contra las reglas de Identity, sin guardarla) y manda
 * 6 dígitos al correo (llega al destinatario real también en STG). La contraseña se vuelve a mandar en confirm.
 * POST api/partnership-signup/start (anónimo). Devuelve el correo enmascarado para la pantalla de verificación.
 */
export async function startPartnershipSignup(input: PartnerSignupStartInput): Promise<Result<string, PartnerSignupError>> {
  try {
    const res = await fetchPostPublic<{ maskedEmail?: string }>(
      API_ROUTES.PARTNERSHIP_SIGNUP.START,
      {
        code: input.code,
        fullName: input.fullName.trim(),
        email: input.email.trim(),
        phone: input.phone?.trim() || null,
        password: input.password,
      },
      "partnership_signup",
      { headers: await clientIpHeader() },
    );
    return ok(res?.maskedEmail ?? input.email.trim());
  } catch (e) {
    if (e instanceof ApiError) return err({ statusCode: e.status, errorCode: e.errorCode, message: e.message });
    console.error("[startPartnershipSignup] Error:", e instanceof Error ? e.message : String(e));
    return err({ statusCode: 500, message: "No pudimos crear tu usuario. Intenta de nuevo." });
  }
}
