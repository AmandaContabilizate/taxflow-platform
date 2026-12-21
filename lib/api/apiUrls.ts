import "server-only";

const BASE_IDENTITY = process.env.API_BASE_IDENTITY || "https://localhost:7125/api";
const BASE_PROCEDURES = process.env.API_BASE_PROCEDURES || "https://localhost:7165/api";
const BASE_REPORTS = process.env.API_BASE_REPORTS || "https://localhost:7126/api";
const BASE_GEORGE = `${BASE_PROCEDURES}/george`;

const DbOrigin = "/SQLServer";

export const API_BASE_URLS = {
  default: BASE_IDENTITY,
  auth: `${BASE_IDENTITY}/auth${DbOrigin}`,
  users: `${BASE_IDENTITY}/users${DbOrigin}`,
  taxpayers: `${BASE_IDENTITY}/taxpayers${DbOrigin}`,
  catalogs: `${BASE_IDENTITY}/catalogs${DbOrigin}`,
  metadata: `${BASE_IDENTITY}/metadata${DbOrigin}`,
  roles: `${BASE_IDENTITY}/roles${DbOrigin}`,
  declaration: `${BASE_PROCEDURES}/declaration${DbOrigin}`,
  declarations_procedures: `${BASE_PROCEDURES}/declarations`,
  declaration_report: `${BASE_PROCEDURES}/DeclarationReport`,
  vault: `${BASE_PROCEDURES}/vault${DbOrigin}`,
  cfdi: `${BASE_PROCEDURES}/cfdi${DbOrigin}`,
  catalogs_procedures: `${BASE_PROCEDURES}/catalogs${DbOrigin}`,
  finances: `${BASE_PROCEDURES}/finances${DbOrigin}`,
  accountant_assignments: `${BASE_PROCEDURES}/accountant-assignments`,
  annual_declarations: `${BASE_PROCEDURES}/annual-declarations`,
  stripe: `${BASE_PROCEDURES}/stripe`,
  payment_link: `${BASE_PROCEDURES}/payment-link`,
  referrals: `${BASE_PROCEDURES}/referrals`,
  george: BASE_GEORGE,
  partnership: `${BASE_PROCEDURES}/partnership`,
  /** Identity: consentimiento de ligas aliado-contribuyente (Partner API v1). */
  partner_consent: `${BASE_IDENTITY}/partners`,
  /** Procedures: pantalla Admin Partners (vigilancia de la API para aliados). */
  admin_partners: `${BASE_PROCEDURES}/admin-partners`,
  // Personal interno: scopes de la Partner API concedidos a cada aliado (Backoffice.ManageEmpresas).
  partnership_admin: `${BASE_PROCEDURES}/partnership-admin`,
  classification_rules_admin: `${BASE_PROCEDURES}/classification-rules-admin`,
  timbrame: `${BASE_PROCEDURES}/timbrame${DbOrigin}`,
  // 612: activos fijos y saldos a favor de IVA. Sin /SQLServer.
  fixed_assets: `${BASE_PROCEDURES}/FixedAssets`,
  iva_favor_balances: `${BASE_PROCEDURES}/IvaFavorBalances`,
  // Reports
  sales_procedures: `${BASE_PROCEDURES}/sales`,
  dashboard_reports: `${BASE_REPORTS}/dashboard${DbOrigin}`,
  declarations_reports: `${BASE_REPORTS}/declarations`,
  sales_reports: `${BASE_REPORTS}/sales`,
  taxpayers_reports: `${BASE_REPORTS}/taxpayers`,
  // Diagnóstico fiscal bajo demanda (Identity). OJO: NO lleva /SQLServer.
  diagnostico: `${BASE_IDENTITY}/diagnostico`,
  marketing: `${BASE_IDENTITY}/Marketing`,
  push_tokens: `${BASE_IDENTITY}/PushTokens`,
  users_reports: `${BASE_REPORTS}/users`,
  team: `${BASE_IDENTITY}/team`,
  partners: `${BASE_PROCEDURES}/partners`,
  // Perfil Empresa, lado backoffice (perfil de empresa de una alianza). Sin /SQLServer.
  empresas: `${BASE_PROCEDURES}/empresas`,
  // Perfil Empresa, lado empresa ("Mi empresa": la alianza sale del token). Sin /SQLServer.
  empresa: `${BASE_PROCEDURES}/empresa`,
  // Tips fiscales al cliente (spec-tips-fiscales): cliente, catálogo y cron. Sin /SQLServer.
  tips: `${BASE_PROCEDURES}/tips`,
  // Tips del expediente del cliente (api/taxpayers/{id}/tips). Sin /SQLServer.
  taxpayer_tips: `${BASE_PROCEDURES}/taxpayers`,
  // Lado de la persona: "Empresas que pueden ver mi información" (consentimiento). Sin /SQLServer.
  mis_empresas: `${BASE_PROCEDURES}/mis-empresas`,
  // Usuarios de mi empresa (Identity): alta, rol y baja de quien entra al portal de la empresa. Sin /SQLServer.
  empresa_usuarios: `${BASE_IDENTITY}/empresa-usuarios`,
  // Código de alta de aliados (Identity). Interno: generar/listar/revocar (claim GerenciaComercial.CreatePartnershipSignupCode).
  partnership_signup_codes: `${BASE_IDENTITY}/partnership-signup-codes`,
  // Público (anónimo): el aliado canjea el código en /auth/alta-aliado.
  partnership_signup: `${BASE_IDENTITY}/partnership-signup`,
  discount_codes: `${BASE_PROCEDURES}/discount-codes`,
  /** Catálogo de productos (planes, trámites, servicios): ABC en Procedures. */
  subscription_plan_admin: `${BASE_PROCEDURES}/subscription-plan-admin`,
  /** Cola de aprovisionamiento de servicios adicionales (Procedures). */
  aprovisionamiento: `${BASE_PROCEDURES}/aprovisionamiento`,
  /** Servicios adicionales del cliente (Trámites → Servicios). */
  mis_servicios: `${BASE_PROCEDURES}/mis-servicios`,
  commissions: `${BASE_PROCEDURES}/commissions`,
  assignments: `${BASE_PROCEDURES}/assignments`,
  notification_prefs: `${BASE_PROCEDURES}/Notification${DbOrigin}`,
  user_notifications: `${BASE_PROCEDURES}/v1/user-notifications`,
  // Monitor de descargas SAT (solo Developer). Sin /SQLServer.
  download_monitor: `${BASE_PROCEDURES}/download-monitor`,
  // Descarga especial (staff): solicitud puntual por RFC y rango + historial. Procedures, sin /SQLServer.
  special_downloads: `${BASE_PROCEDURES}/special-downloads`,
  // Simulador de STG (solo STG; en Producción responde 404). Procedures, sin /SQLServer.
  staging_simulator: `${BASE_PROCEDURES}/staging-simulator`,
  // Cancelación comercial (gerencia de ventas): motivos, cancelar y reactivar declaraciones
  // viven en Procedures; búsqueda, listado del RFC e historial en Reports. Sin /SQLServer.
  cancellations: `${BASE_PROCEDURES}/cancellations`,
  cancellations_reports: `${BASE_REPORTS}/cancellations`,
  // Canje de SAC de declaraciones canceladas por baja de régimen (estatus 18). Procedures, sin /SQLServer.
  regime_cancellations: `${BASE_PROCEDURES}/regime-cancellations`,
  // Modo de regularización 612 (SAC): maestro, seguimiento, historial, vista previa y cambio de modo. Procedures, sin /SQLServer.
  regularization_modes: `${BASE_PROCEDURES}/regularization-modes`,
  // Baja/reactivación de contribuyente (Identity, TaxpayerDeactivationController): ruta base
  // `api/taxpayers/{id}/...` sin /SQLServer, distinta del TaxpayersController (`taxpayers`).
  taxpayer_deactivation: `${BASE_IDENTITY}/taxpayers`,
} as const;

export type ApiType = keyof typeof API_BASE_URLS;

export function getBaseUrl(apiType: ApiType = "default"): string {
  const url = API_BASE_URLS[apiType];
  if (!url) {
    throw new Error(
      `[apiUrls] No hay URL base configurada para apiType="${apiType}".`,
    );
  }
  return url;
}

const SYSTEM_ORIGIN_ID = Number(process.env.SYSTEM_ORIGIN_ID ?? 4);

export function getSystemOriginId(): number {
  return Number.isInteger(SYSTEM_ORIGIN_ID) ? SYSTEM_ORIGIN_ID : 4;
}

export function getExternalAuthUrl(provider: "google" | "facebook" | "apple"): string {
  return `${getBaseUrl("auth")}/${provider}/${getSystemOriginId()}`;
}

export { SYSTEM_ORIGIN_ID };
