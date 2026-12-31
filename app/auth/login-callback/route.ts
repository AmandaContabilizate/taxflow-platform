import { decodeJwt } from "jose";
import { NextResponse, type NextRequest } from "next/server";
import { clearSessionCookies, setSessionCookies } from "@/features/auth/actions";
import { clearPostLogin, markPostLogin } from "@/features/auth/actions/markPostLogin.action";
import { saveMfaChallenge } from "@/features/auth/lib/mfaChallenge";
import { isDashboardDestination } from "@/features/auth/lib/postLoginCookie";
import { resolveLoginDestination } from "@/features/auth/lib/resolveLoginDestination";
import { resolveSsoLanding } from "@/features/auth/lib/ssoLandingScreen";
import { API_ROUTES, ApiError, fetchPostPublic } from "@/lib/api";
import { PROTECTED_ROUTES, PUBLIC_ROUTES, resolveRedirectBase } from "@/lib/routes";

/** Respuesta de POST /api/auth/external-exchange. */
interface ExternalExchangeResponse {
  token: string;
  expiresAt?: string;
}

/**
 * Canjea el código de un solo uso del callback por el JWT. Va por servidor (nunca desde el navegador).
 * null = código inválido/vencido/ya usado o el back no respondió: el llamador regresa al login.
 */
async function exchangeLoginCode(code: string): Promise<ExternalExchangeResponse | null> {
  try {
    const data = await fetchPostPublic<ExternalExchangeResponse>(
      API_ROUTES.AUTH.EXTERNAL_EXCHANGE,
      { code },
      "auth",
    );
    return data?.token ? data : null;
  } catch (e) {
    // Nunca se registra el código (es una credencial de un solo uso).
    const detail = e instanceof ApiError ? `${e.status} ${e.errorCode ?? ""}`.trim() : String(e);
    console.error("[auth/login-callback] canje de código falló:", detail);
    return null;
  }
}

/**
 * Destino al que el backend redirige tras el handshake OAuth (Google/
 * Facebook) o el puente SSO de partners (/api/public/validate). Lee los
 * datos de sesión de la query string, detecta si la petición viene de un
 * iframe (embedding de partner) vía el header Sec-Fetch-Dest, y establece
 * la sesión con las cookies apropiadas para ese contexto.
 *
 * El JWT llega de dos formas: `?token=` (legado) o `?code=` (un solo uso,
 * que se canjea aquí). El back manda `code` cuando el origen está en
 * `Authentication:Redirect:CodeExchangeOrigins`: el JWT del Administrador
 * (~150 permisos, >5.7 KB) rebasa el límite de URL de la capa de entrada de
 * Azure (431) y además no debe quedar en historial/logs/Referer.
 */
export async function GET(request: NextRequest) {
  const params = request.nextUrl.searchParams;

  let token = params.get("token");
  const email = params.get("email") ?? undefined;
  const fullName = params.get("name") ?? undefined;
  const rfc = params.get("rfc") ?? undefined;
  const userId = params.get("userId") ?? undefined;
  let expiresAt = params.get("expiresAt") ?? undefined;
  const refreshToken = params.get("temp") ?? undefined;
  // Puente SSO de partners: si el back no manda el dato, /validate lo resuelve en /dashboard.
  const emailChangeBlockedParam = params.get("emailChangeBlocked");
  const emailChangeBlocked =
    emailChangeBlockedParam == null ? undefined : emailChangeBlockedParam.toLowerCase() === "true";
  const emailChangeBlockedReason = params.get("emailChangeBlockedReason") ?? undefined;

  // Google, Facebook o Apple ya confirmaron la identidad y al personal le falta el código.
  const mfaTicket = params.get("mfa");
  if (mfaTicket) {
    const next = await saveMfaChallenge({
      ticket: mfaTicket,
      setupRequired: params.get("setup") === "1",
      rememberMe: false,
    });
    return NextResponse.redirect(new URL(next, resolveRedirectBase(request.url)));
  }

  const code = params.get("code");
  if (!token && code) {
    const exchanged = await exchangeLoginCode(code);
    if (!exchanged) {
      return NextResponse.redirect(new URL(PUBLIC_ROUTES.LOGIN, resolveRedirectBase(request.url)));
    }
    token = exchanged.token;
    // El vencimiento del back viaja en ISO (inequívoco); el de la URL es texto con la cultura del servidor.
    expiresAt = exchanged.expiresAt ?? expiresAt;
  }

  if (!token) {
    return NextResponse.redirect(new URL(PUBLIC_ROUTES.LOGIN, resolveRedirectBase(request.url)));
  }

  const isEmbedded = request.headers.get("sec-fetch-dest") === "iframe";

  await clearSessionCookies();
  await setSessionCookies(
    { token, refreshToken, email, fullName, userId, rfc, expiresAt, emailChangeBlocked, emailChangeBlockedReason },
    { embedded: isEmbedded },
  );

  const { role } = decodeJwt(token) as { role?: string };
  const destination = resolveLoginDestination({
    role,
    rfc,
    fullName,
    fallback: PROTECTED_ROUTES.DASHBOARD,
  });

  // SSO de aliados con pantalla de llegada (p. ej. screen=plan → «Mi plan»): manda sobre el inicio y sobre la
  // redirección automática a Diagnóstico. Si el usuario aún debe completar onboarding/perfil, eso va primero.
  const landing = isDashboardDestination(destination) ? resolveSsoLanding(params.get("screen")) : null;
  if (landing) {
    await clearPostLogin();
    return NextResponse.redirect(new URL(landing, resolveRedirectBase(request.url)));
  }

  if (isDashboardDestination(destination)) await markPostLogin();

  return NextResponse.redirect(new URL(destination, resolveRedirectBase(request.url)));
}
