"use server";

import { decodeJwt } from "jose";
import { ApiError, fetchPostPublic, getErrorMessage, hasErrorCode } from "@/lib/api";
import { API_ROUTES } from "@/lib/api/apiRoutes";
import { type Result, err, ok } from "@/lib/common";
import { readMfaChallenge } from "../lib/mfaChallenge";
import { isDashboardDestination } from "../lib/postLoginCookie";
import { resolveLoginDestination } from "../lib/resolveLoginDestination";
import type { LoginResponse, MfaError, MfaSetup } from "../types";
import { markPostLogin } from "./markPostLogin.action";
import { clearSessionCookies, setSessionCookies } from "./setSessionCookies.action";

const EXPIRED: MfaError = {
  errorCode: "MFA_TICKET_INVALID",
  message: getErrorMessage("MFA_TICKET_INVALID"),
};

function toMfaError(e: unknown): MfaError {
  if (e instanceof ApiError && hasErrorCode(e.errorCode)) {
    return { errorCode: e.errorCode, message: getErrorMessage(e.errorCode) };
  }
  console.error("[mfa] Error:", e instanceof ApiError ? e.status : String(e));
  return { message: "No pudimos verificar el código. Intenta de nuevo." };
}

/** Pide la llave para ligar la aplicación de códigos. */
export async function setupMfa(): Promise<Result<MfaSetup, MfaError>> {
  const challenge = await readMfaChallenge();
  if (!challenge) return err(EXPIRED);
  try {
    return ok(
      await fetchPostPublic<MfaSetup>(API_ROUTES.AUTH.MFA_SETUP, { ticket: challenge.ticket }, "auth"),
    );
  } catch (e) {
    return err(toMfaError(e));
  }
}

/** Comprueba el código y abre la sesión. `recoveryCodes` solo llega al ligar la aplicación. */
export async function verifyMfa(
  code: string,
): Promise<Result<{ destination: string; recoveryCodes: string[] | null }, MfaError>> {
  const challenge = await readMfaChallenge();
  if (!challenge) return err(EXPIRED);
  try {
    const { login, recoveryCodes } = await fetchPostPublic<{
      login: LoginResponse;
      recoveryCodes?: string[] | null;
    }>(API_ROUTES.AUTH.MFA_VERIFY, { ticket: challenge.ticket, code }, "auth");

    // Puede haber una sesión de cliente abierta (cambio de rol): se reemplaza completa.
    await clearSessionCookies();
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
      { rememberMe: challenge.rememberMe },
    );
    // El reto no se borra aquí: Next vuelve a dibujar esta página al cambiar las cookies y, sin reto, la
    // cerraría antes de mostrar los códigos de respaldo. Vence solo a los 10 minutos y pide un código nuevo.

    const { role } = decodeJwt(login.token) as { role?: string };
    const destination = resolveLoginDestination({
      role,
      rfc: login.rfc,
      fullName: login.fullName,
      fallback: challenge.redirectTo,
    });
    if (isDashboardDestination(destination)) await markPostLogin();
    return ok({ destination, recoveryCodes: recoveryCodes ?? null });
  } catch (e) {
    return err(toMfaError(e));
  }
}
