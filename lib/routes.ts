/**
 * Rutas del frontend.
 * - PUBLIC_ROUTES: accesibles sin sesión
 * - PROTECTED_ROUTES: requieren auth
 * - AUTH_REDIRECT_ROUTES: si el usuario YA está logueado y entra a una de estas
 *   (típicamente /auth/login), se le redirige al dashboard
 */

export const PUBLIC_ROUTES = {
  HOME: "/",
  LOGIN: "/auth/login",
  LOGOUT: "/auth/logout",
  PRIVACY: "/privacy-policy",
  PLANS: "/planes",
  PAYMENT_SUCCESS: "/pago-exitoso",
  SESSION_ENDED: "/session-ended",
  LOGIN_CALLBACK: "/auth/login-callback",
  FORGOT_PASSWORD: "/auth/forgot-password",
  RESET_PASSWORD: "/auth/reset-password",
  COMPLETE_PROFILE: "/auth/complete-profile",
  /** Segundo paso del inicio de sesión del personal (código de la aplicación). */
  SECOND_FACTOR: "/auth/verificacion",
  /** Reporte de la declaración: /reporte?t={token cifrado del correo}. */
  DECLARATION_REPORT: "/reporte",
  /** Pago por transferencia desde el WebView de la app: /pago?t={token corto de canje}. */
  PAYMENT: "/pago",
  /** Baja de cuenta sin sesión: valida correo + contraseña contra Identity. */
  DELETE_ACCOUNT: "/eliminar-cuenta",
  /** El aliado canjea su código de alta y crea su usuario administrador: /auth/alta-aliado?codigo=ALTA-…. */
  PARTNER_SIGNUP: "/auth/alta-aliado",
} as const;

export const PROTECTED_ROUTES = {
  DASHBOARD: "/dashboard",
  ONBOARDING: "/onboarding",
  NOTIFICATIONS: "/notifications",
} as const;

// Si el usuario ya tiene sesión, NO debería ver estas páginas → redirige al dashboard.
export const AUTH_REDIRECT_ROUTES: string[] = [PUBLIC_ROUTES.LOGIN, PUBLIC_ROUTES.HOME];

// Rutas públicas adicionales que no requieren auth pero tampoco redirigen.
export const PUBLIC_NONAUTH_ROUTES: string[] = [
  PUBLIC_ROUTES.LOGOUT,
  PUBLIC_ROUTES.PRIVACY,
  PUBLIC_ROUTES.PLANS,
  PUBLIC_ROUTES.PAYMENT_SUCCESS,
  PUBLIC_ROUTES.SESSION_ENDED,
  PUBLIC_ROUTES.LOGIN_CALLBACK,
  PUBLIC_ROUTES.FORGOT_PASSWORD,
  PUBLIC_ROUTES.RESET_PASSWORD,
  PUBLIC_ROUTES.SECOND_FACTOR,
  PUBLIC_ROUTES.DECLARATION_REPORT,
  PUBLIC_ROUTES.DELETE_ACCOUNT,
  PUBLIC_ROUTES.PAYMENT,
  PUBLIC_ROUTES.PARTNER_SIGNUP,
];

export const PUBLIC_NO_AUTH_PATTERNS: RegExp[] = [
  /^\/api\/webhooks(\/.*)?$/, // webhooks de Stripe etc.
  // Consentimiento del dueño de un RFC para un aliado (Partner API): /consentimiento/{token del correo}.
  /^\/consentimiento\/[A-Za-z0-9_-]{20,100}$/,
  // Previsualizaciones con datos simulados (app/dev/*): solo existen en `next dev`.
  ...(process.env.NODE_ENV === "development" ? [/^\/dev(\/.*)?$/] : []),
];

export function isPublicDynamicRoute(pathname: string): boolean {
  return PUBLIC_NO_AUTH_PATTERNS.some((p) => p.test(pathname));
}

export function shouldRedirectIfAuthenticated(pathname: string): boolean {
  return AUTH_REDIRECT_ROUTES.includes(pathname);
}

export function isPublicRoute(pathname: string): boolean {
  return (
    AUTH_REDIRECT_ROUTES.includes(pathname) ||
    PUBLIC_NONAUTH_ROUTES.includes(pathname) ||
    isPublicDynamicRoute(pathname)
  );
}

/**
 * Origen público real del frontend. request.url puede reflejar el hostname
 * interno del contenedor (Azure App Service) en vez del dominio público —
 * usar API_PUBLIC_FRONTEND_URL cuando esté configurada evita redirects
 * same-origin rotos tras el callback de OAuth.
 */
export function resolveRedirectBase(requestUrl: string): string {
  return process.env.API_PUBLIC_FRONTEND_URL || requestUrl;
}
