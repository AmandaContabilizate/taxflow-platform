"use server";

import { decodeJwt } from "jose";
import { ApiError, fetchPostPublic } from "@/lib/api";
import { API_ROUTES } from "@/lib/api/apiRoutes";
import { type Result, err, ok } from "@/lib/common";
import { PROTECTED_ROUTES, PUBLIC_ROUTES } from "@/lib/routes";
import { clientIpHeader } from "../lib/clientIpHeader";
import { resolveLoginDestination } from "../lib/resolveLoginDestination";
import type { LoginResponse, PartnerSignupError, PartnerSignupStartInput } from "../types";
import { setSessionCookies } from "./setSessionCookies.action";

interface ConfirmResponse {
  login?: LoginResponse | null;
  errorCode?: string | null;
  message?: string | null;
}

/**
 * Alta de aliado, paso 3: valida los 6 dígitos, canjea el código (un solo uso) y deja al usuario como
 * administrador de la empresa del código. Nombre, teléfono y contraseña viajan aquí (no en start): el backend
 * los fija solo para quien demuestra recibir el correo. Inicia la sesión como signIn y devuelve a dónde mandarlo.
 * POST api/partnership-signup/confirm (anónimo).
 */
export async function confirmPartnershipSignup(
  input: PartnerSignupStartInput & { verificationCode: string },
): Promise<Result<string, PartnerSignupError>> {
  try {
    const response = await fetchPostPublic<ConfirmResponse>(
      API_ROUTES.PARTNERSHIP_SIGNUP.CONFIRM,
      {
        code: input.code,
        email: input.email.trim(),
        verificationCode: input.verificationCode.trim(),
        fullName: input.fullName.trim(),
        phone: input.phone?.trim() || null,
        password: input.password,
        rememberMe: false,
      },
      "partnership_signup",
      { headers: await clientIpHeader() },
    );

    const login = response?.login;
    if (!login?.token) {
      // LOGIN_REQUIRED: el usuario quedó creado pero no hubo token; que entre por el login normal.
      return ok(PUBLIC_ROUTES.LOGIN);
    }

    await setSessionCookies(
      {
        token: login.token,
        refreshToken: login.refreshToken,
        email: login.email,
        fullName: login.fullName,
        userId: login.userId,
        rfc: login.rfc,
        expiresAt: login.expiresAt,
        emailChangeBlocked: login.emailChangeBlocked,
        emailChangeBlockedReason: login.emailChangeBlockedReason,
      },
      { rememberMe: false },
    );

    const { role } = decodeJwt(login.token) as { role?: string };
    return ok(
      resolveLoginDestination({
        role,
        rfc: login.rfc,
        fullName: login.fullName,
        fallback: PROTECTED_ROUTES.DASHBOARD,
      }),
    );
  } catch (e) {
    if (e instanceof ApiError) return err({ statusCode: e.status, errorCode: e.errorCode, message: e.message });
    console.error("[confirmPartnershipSignup] Error:", e instanceof Error ? e.message : String(e));
    return err({ statusCode: 500, message: "No pudimos crear tu usuario. Intenta de nuevo." });
  }
}
