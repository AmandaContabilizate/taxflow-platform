import "server-only";

import { cookies } from "next/headers";
import { ApiError } from "@/lib/api";
import { PROTECTED_ROUTES, PUBLIC_ROUTES } from "@/lib/routes";

const COOKIE = "mfa_challenge";
/** Igual que la vigencia del ticket en Identity. */
const MAX_AGE_SECONDS = 600;

export interface MfaChallenge {
  ticket: string;
  setupRequired: boolean;
  rememberMe: boolean;
  redirectTo: string;
}

/** Solo rutas internas: el destino puede venir de `?from=`. */
function safePath(path: string | undefined): string {
  return path && /^\/(?![/\\])/.test(path) ? path : PROTECTED_ROUTES.DASHBOARD;
}

/** Guarda el reto en una cookie que el navegador no puede leer y devuelve la pantalla del código. */
export async function saveMfaChallenge(
  challenge: Omit<MfaChallenge, "redirectTo"> & { redirectTo?: string },
): Promise<string> {
  const cookieStore = await cookies();
  cookieStore.set(
    COOKIE,
    JSON.stringify({ ...challenge, redirectTo: safePath(challenge.redirectTo) }),
    {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: MAX_AGE_SECONDS,
    },
  );
  return PUBLIC_ROUTES.SECOND_FACTOR;
}

export async function readMfaChallenge(): Promise<MfaChallenge | null> {
  const raw = (await cookies()).get(COOKIE)?.value;
  if (!raw) return null;
  try {
    const value = JSON.parse(raw) as MfaChallenge;
    return value.ticket ? { ...value, redirectTo: safePath(value.redirectTo) } : null;
  } catch {
    return null;
  }
}

export async function clearMfaChallenge(): Promise<void> {
  (await cookies()).delete(COOKIE);
}

/** Si Identity respondió que falta el código, guarda el reto y devuelve a dónde ir; si no, null. */
export async function mfaRedirectFrom(
  error: unknown,
  options: { rememberMe?: boolean; redirectTo?: string } = {},
): Promise<string | null> {
  if (!(error instanceof ApiError) || error.errorCode !== "MFA_REQUIRED") return null;
  const body = error.body as { mfaTicket?: string; mfaSetupRequired?: boolean } | undefined;
  if (!body?.mfaTicket) return null;
  return saveMfaChallenge({
    ticket: body.mfaTicket,
    setupRequired: Boolean(body.mfaSetupRequired),
    rememberMe: Boolean(options.rememberMe),
    redirectTo: options.redirectTo,
  });
}
