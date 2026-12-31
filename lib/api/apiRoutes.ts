/** Query de `issued|received-invoices-declaration`: el rango de meses es cerrado. */
export interface DeclarationPeriodInvoicesParams {
  rfc: string
  year: number
  beginMonth: number
  endMonth: number
  /** Id interno de Users.TaxRegimes, no el código SAT. */
  idRegime: number
}

function periodInvoicesQuery(p: DeclarationPeriodInvoicesParams): string {
  const qs = new URLSearchParams({
    rfc: p.rfc,
    year: String(p.year),
    beginMonth: String(p.beginMonth),
    endMonth: String(p.endMonth),
    idRegime: String(p.idRegime),
  })
  return `?${qs.toString()}`
}

/** Query común de los listados del contador (nivel 1 y nivel 2). */
interface TaxpayerListQuery {
  skip?: number
  take?: number
  /** 1 solo regularizaciones, 2 solo a futuro, ausente = ambas. */
  kind?: 1 | 2
  /** Id interno de Users.TaxRegimes, NO el código SAT. */
  taxRegimeId?: number
  /** Solo periodos de calendario aún no vencidos (`>=` ancla). No lo acepta regularization-taxpayers. */
  onlyUpcoming?: boolean
  /** Mismo periodo próximo a trabajar, pero `==` ancla en vez de `>=`. */
  upcomingExact?: boolean
  /** Ejercicio pedido; va junto con `periodMonth` o ninguno de los dos. */
  periodYear?: number
  /** Mes de cierre 1-12 pedido; va junto con `periodYear` o ninguno de los dos. */
  periodMonth?: number
  /** Id de `DeclarationStatus` (`Declarations.Declaration.IdStatusDeclaration`). "En proceso" = 15. */
  statusId?: number
  /** AspNetUsers.SystemOriginId del cliente (2 = godin). Con godin el back incluye las declaraciones 605. */
  origins?: number[]
  /** Nivel del semáforo de posteo (solo con `statusId: 11`); el back evalúa todo y pagina en memoria. */
  readiness?: "ok" | "warning" | "blocked"
  /** Estado de la CIEC del contribuyente: 0 sin verificar, 1 válida, 2 inválida. */
  ciecState?: number
  /** Tipo de presentación: normal (ComplementNumber = 0) o complementaria (> 0). */
  presentacion?: "normal" | "complementaria"
  /** Conteo por nivel del semáforo sobre todo el universo filtrado (solo declarations-by-taxpayer con `statusId: 11`). */
  includeReadinessCounts?: boolean
}

export interface TaxpayerGroupsQuery extends TaxpayerListQuery {
  search?: string
  /** Solo gerencia (claim AssignAccountant); el back lo ignora en silencio si no aplica. */
  accountantUserId?: string
  /**
   * Descargas SAT del periodo (solo periodos mensuales): `invoices-partial` = facturas emitidas y
   * recibidas ya cubren el mes completo (aunque falte la cola 1-6 del mes siguiente), `all` = las
   * cuatro descargas (facturas y retenciones) completas. Entra el contribuyente con AL MENOS UNA
   * declaración que cumpla. Solo lo acepta declaration-taxpayers (no regularization-taxpayers).
   */
  downloads?: "invoices-partial" | "all"
}

export interface TaxpayerPurchasesQuery extends TaxpayerListQuery {
  rfc?: string
}

function taxpayerListQuery(p: TaxpayerListQuery): URLSearchParams {
  const qs = new URLSearchParams({
    skip: String(p.skip ?? 0),
    take: String(p.take ?? 50),
  })
  if (p.kind) qs.set("kind", String(p.kind))
  if (p.taxRegimeId) qs.set("taxRegimeId", String(p.taxRegimeId))
  if (p.onlyUpcoming) qs.set("onlyUpcoming", "true")
  if (p.upcomingExact) qs.set("upcomingExact", "true")
  if (p.periodYear != null) qs.set("periodYear", String(p.periodYear))
  if (p.periodMonth != null) qs.set("periodMonth", String(p.periodMonth))
  if (p.statusId) qs.set("statusId", String(p.statusId))
  if (p.readiness) qs.set("readiness", p.readiness)
  if (p.ciecState != null) qs.set("ciecState", String(p.ciecState))
  if (p.presentacion) qs.set("presentacion", p.presentacion)
  if (p.includeReadinessCounts) qs.set("includeReadinessCounts", "true")
  if (p.origins?.length) qs.set("origins", p.origins.join(","))
  return qs
}

function taxpayerGroupsQuery(p: TaxpayerGroupsQuery): string {
  const qs = taxpayerListQuery(p)
  if (p.search) qs.set("search", p.search)
  if (p.accountantUserId) qs.set("accountantUserId", p.accountantUserId)
  if (p.downloads) qs.set("downloads", p.downloads)
  return `?${qs.toString()}`
}

function taxpayerPurchasesQuery(p: TaxpayerPurchasesQuery): string {
  const qs = taxpayerListQuery(p)
  if (p.rfc) qs.set("rfc", p.rfc)
  return `?${qs.toString()}`
}

/** Query de `export-report`: mismos filtros del modal de exportación, todos opcionales. */
export interface ExportDeclarationsReportQuery {
  /** 1 solo regularizaciones, 2 solo a futuro, ausente = ambas. Lo impone la pantalla. */
  kind?: 1 | 2
  search?: string
  /** Id interno de Users.TaxRegimes, NO el código SAT. */
  taxRegimeId?: number
  statusId?: number
  fiscalYear?: number
  /** Mes calendario 1-12 (el backend lo traduce a PeriodValueId). */
  month?: number
  /** 1 válida, 2 inválida, 0 no registrada, ausente = todas. */
  ciecState?: 0 | 1 | 2
  /** Se ignora en el backend si el caller no tiene el claim AssignAccountant. */
  accountantUserId?: string
  /** AspNetUsers.SystemOriginId del cliente (2 = godin); con godin incluye sus declaraciones 605. */
  origins?: number[]
}

function exportReportQuery(p: ExportDeclarationsReportQuery): string {
  const qs = new URLSearchParams()
  if (p.kind) qs.set("kind", String(p.kind))
  if (p.search) qs.set("search", p.search)
  if (p.taxRegimeId) qs.set("taxRegimeId", String(p.taxRegimeId))
  if (p.statusId) qs.set("statusId", String(p.statusId))
  if (p.fiscalYear) qs.set("fiscalYear", String(p.fiscalYear))
  if (p.month) qs.set("month", String(p.month))
  if (p.ciecState != null) qs.set("ciecState", String(p.ciecState))
  if (p.accountantUserId) qs.set("accountantUserId", p.accountantUserId)
  if (p.origins?.length) qs.set("origins", p.origins.join(","))
  const s = qs.toString()
  return `/export-report${s ? `?${s}` : ""}`
}

export const API_ROUTES = {
  AUTH: {
    LOGIN: "/login",
    SIGN_OUT: "/signout",
    VALIDATE: "/validate",
    /** POST auth (Identity). Re-emite el access token (sliding expiration) con un JWT aún válido. */
    REFRESH: "/refresh",
    /**
     * POST auth (Identity), anonimo. Canjea el `?code=` de un solo uso del callback del login externo
     * (Google/Facebook/Apple, SSO de partners) por el JWT: `{ code }` → `{ token, expiresAt }`. El back lo
     * manda en vez de `?token=` porque el JWT del Administrador rebasa el límite de URL (431).
     */
    EXTERNAL_EXCHANGE: "/external-exchange",
    /** POST auth (Identity), anonimo. `{ ticket }` → `{ secret, otpAuthUri, account }` para ligar la aplicación de códigos. */
    MFA_SETUP: "/mfa/setup",
    /** POST auth (Identity), anonimo. `{ ticket, code }` → `{ login, recoveryCodes }` (los de respaldo, solo la primera vez). */
    MFA_VERIFY: "/mfa/verify",
    /** POST auth (Identity), anonimo. Desactiva la cuenta (isActive = 0) validando email + password. */
    DELETE_ACCOUNT: "/delete-account",
  },
  USERS: {
    ROOT: "",
    GET: (id: string) => `/${id}`,
    MY_INFO: "/my-info",
    /** POST users (Identity). El systemOriginId va en ruta; sin el, el back asume 1 (Contabox). */
    SEND_CODE: (systemOriginId?: number) =>
      systemOriginId == null ? "/SendCode" : `/SendCode/${systemOriginId}`,
    EXIST_EMAIL: (email: string) => `/ExistEmail/${encodeURIComponent(email)}`,
    VALIDATE_CODE: "/ValidateConfirmationCode",
    COMPLETE_PROFILE: "/CompleteUserProfile",
    /** POST users (Identity). El systemOriginId va en ruta; sin el, el back asume 1 (Contabox). */
    FORGOT_PASSWORD: (systemOriginId?: number) =>
      systemOriginId == null ? "/forgot-password" : `/forgot-password/${systemOriginId}`,
    RESET_PASSWORD: "/reset-password",
    /** GET users (Identity), anónimo. Estado de la liga de invitación de empresa (?ref=EMP-…). */
    COMPANY_INVITE: (ref: string) => `/company-invite/${encodeURIComponent(ref)}`,
    /** POST users (Identity), anónimo. Define la contraseña de la cuenta creada por la invitación e inicia sesión. */
    COMPANY_INVITE_SET_PASSWORD: "/company-invite/set-password",
    UPDATE_PASSWORD: "/UpdatePassword",
    ASSIGN_ROLE: "/assign-role",
    REMOVE_ROLE: "/remove-role",
    /** POST users (Identity). Alta administrativa: el server genera la contraseña y manda el correo. Claim CreateUser. */
    CREATE_USER: "/create-user",
    ROLES: (userId: string) => `/${encodeURIComponent(userId)}/roles`,
    SWITCH_ROLE: "/switch-role",
    /** GET users (Identity). Roles del propio usuario, sin AssignRole: selector "Cambiar de rol". */
    MY_ROLES: "/me/roles",
    /** GET/PUT users (Identity, solo [Authorize]). Preferencias de UI propias: decoración de temporada. */
    MY_PREFERENCES: "/me/preferences",
    /** POST users (Identity). Baja Soft de TODOS los contribuyentes y de la cuenta (flujo legado, solo contraseña). */
    DELETE_ACCOUNT: "/delete-account",
    /** GET users (Identity). Contribuyentes activos del usuario con su saldo prepagado, para el modal de baja. */
    MY_TAXPAYERS_DEACTIVATION_PREVIEW: "/me/taxpayers/deactivation-preview",
    /** POST users (Identity). Baja Soft de uno, varios o todos mis contribuyentes (RFC + motivo + contraseña). */
    MY_TAXPAYERS_DEACTIVATE: "/me/taxpayers/deactivate",
    // Cambio de correo del propio usuario (Identity, [Authorize]). Sin estado en el back:
    // newEmail viaja en los tres porque el código TOTP está ligado a ese correo.
    EMAIL_CHANGE_REQUEST: "/email-change/request",
    EMAIL_CHANGE_RESEND: "/email-change/resend",
    EMAIL_CHANGE_CONFIRM: "/email-change/confirm",
    // Cambio de correo de un cliente por staff desde el expediente (policy Contador.UpdateClientEmail).
    // El correo es de la cuenta: afecta a todos sus RFCs (el preview los lista).
    STAFF_EMAIL_CHANGE_PREVIEW: (taxpayerId: number) => `/staff/taxpayers/${taxpayerId}/email-change-preview`,
    STAFF_EMAIL_CHANGE: (taxpayerId: number) => `/staff/taxpayers/${taxpayerId}/email`,
  },
  // Equipo comercial — módulo de comisiones. apiType "team" (Identity)
  TEAM: {
    INVITE: "/invite",
    MEMBERS: "/members",
    MEMBER_PROFILE: (userId: string) =>
      `/members/${encodeURIComponent(userId)}/profile`,
  },
  // Partners y alianzas B2B2C. apiType "partners" (Procedures)
  PARTNERS: {
    LIST: "",
    CREATE: "",
    UPDATE: (id: number) => `/${id}`,
  },
  // Perfil Empresa (backoffice). apiType "empresas" (Procedures). Claim Backoffice.ManageEmpresas.
  EMPRESAS: {
    LIST: "",
    PERFIL: (partnershipId: number) => `/${partnershipId}/perfil`,
    PRECIOS: (partnershipId: number) => `/${partnershipId}/precios`,
    /** Producto Empleados: cupo de declaraciones anuales por ejercicio (spec-vista-empresarial-empleados §5.2). */
    PLAN_ANUAL: (partnershipId: number) => `/${partnershipId}/plan-anual`,
    ACTIVACIONES_PENDIENTES: "/activaciones/pendientes",
    ACTIVAR_PERSONA: (partnershipId: number, personId: number) => `/${partnershipId}/personas/${personId}/activar`,
    LOTES: "/lotes",
    LOTE: (batchId: number) => `/lotes/${batchId}`,
    LOTES_PROPONER: "/lotes/proponer",
    LOTE_APROBAR: (batchId: number) => `/lotes/${batchId}/aprobar`,
    LOTE_CANCELAR: (batchId: number) => `/lotes/${batchId}/cancelar`,
    LOTE_EJECUTAR: (batchId: number) => `/lotes/${batchId}/ejecutar`,
    LOTE_REINTENTAR: (batchId: number) => `/lotes/${batchId}/reintentar`,
    ESTADOS_CUENTA: "/estados-cuenta",
    ESTADO_CUENTA: (statementId: number) => `/estados-cuenta/${statementId}`,
    ESTADOS_CUENTA_CERRAR: "/estados-cuenta/cerrar",
    ESTADO_CUENTA_PAGADO: (statementId: number) => `/estados-cuenta/${statementId}/pagado`,
  },
  // "Mi empresa" (portal de la empresa). apiType "empresa" (Procedures)
  /** Tips fiscales (spec-tips-fiscales §6): cliente (api/tips), catálogo (Fiscal.AdministrarTips) y expediente. */
  TIPS: {
    LIST: "",
    DETAIL: (id: number) => `/${id}`,
    DISMISS: (id: number) => `/${id}/dismiss`,
    CATALOG: "/catalog",
    CATALOG_OPTIONS: "/catalog/options",
    CATALOG_ITEM: (id: number) => `/catalog/${id}`,
    CATALOG_ACTIVE: (id: number) => `/catalog/${id}/active`,
    CATALOG_PREVIEW: "/catalog/preview",
  },
  TAXPAYER_TIPS: {
    LIST: (taxpayerId: number) => `/${taxpayerId}/tips`,
    EVALUATE: (taxpayerId: number) => `/${taxpayerId}/tips/evaluate`,
  },
  EMPRESA: {
    RESUMEN: "/resumen",
    PERSONAS: "/personas",
    PERSONAS_INVITAR: "/personas/invitar",
    PERSONA_BAJA: (personId: number) => `/personas/${personId}/baja`,
    PERSONA_EXPEDIENTE: (personId: number) => `/personas/${personId}/expediente`,
    /** PDF de la constancia u opinión de la persona (según su autorización). */
    PERSONA_DOCUMENTO: (personId: number, tipo: 'constancia' | 'opinion') => `/personas/${personId}/documentos/${tipo}`,
    /** Tablero "Listas del SAT" (69-B vía SíConf). */
    LISTAS_SAT: "/listas-sat",
    FACTURACION: "/facturacion",
    FACTURACION_DETALLE: (statementId: number) => `/facturacion/${statementId}`,
    /** Servicios adicionales por persona (spec-servicios-adicionales §5.2). */
    SERVICIOS: "/personas/servicios",
    SERVICIOS_CONTRATAR: "/personas/servicios/contratar",
    SERVICIO_BAJA: (subscriptionId: number) => `/personas/servicios/${subscriptionId}/baja`,
    /** Producto Empleados (spec-vista-empresarial-empleados §5.2). */
    GASTOS: "/gastos",
    GASTOS_EXPORTAR: "/gastos/exportar",
    PERSONA_GASTOS: (personId: number) => `/personas/${personId}/gastos`,
    RECORDATORIO: "/personas/recordatorio",
    CONFIGURACION: "/configuracion",
  },
  // Usuarios de mi empresa. apiType "empresa_usuarios" (Identity)
  EMPRESA_USUARIOS: {
    LIST: "",
    CREAR: "",
    ROL: (userId: string) => `/${userId}/rol`,
    BAJA: (userId: string) => `/${userId}/baja`,
    ALTA: (userId: string) => `/${userId}/alta`,
  },
  // Códigos de alta de aliados (interno). apiType "partnership_signup_codes" (Identity)
  PARTNERSHIP_SIGNUP_CODES: {
    LIST: (partnershipId: number) => `?partnershipId=${partnershipId}`,
    GENERATE: "",
    REVOKE: (id: number) => `/${id}/revoke`,
  },
  // Canje del código de alta (anónimo). apiType "partnership_signup" (Identity)
  PARTNERSHIP_SIGNUP: {
    VALIDATE: "/validate",
    START: "/start",
    RESEND: "/resend",
    CONFIRM: "/confirm",
  },
  // Servicios adicionales del cliente. apiType "mis_servicios" (Procedures)
  MIS_SERVICIOS: {
    LIST: (rfc?: string) => (rfc ? `?rfc=${encodeURIComponent(rfc)}` : ""),
  },
  // Lado de la persona. apiType "mis_empresas" (Procedures)
  MIS_EMPRESAS: {
    LIST: "",
    CONSENTIMIENTO: (personId: number) => `/${personId}/consentimiento`,
    REVOCAR: (personId: number) => `/${personId}/consentimiento/revocar`,
  },
  // Códigos de descuento. apiType "discount_codes" (Procedures)
  /** Catálogo de productos (apiType subscription_plan_admin, Procedures). Claims Backoffice.ReadProductos / ManageProductos. */
  /** Aprovisionamiento de servicios (apiType aprovisionamiento, Procedures). Claim Backoffice.AprovisionamientoServicios. */
  APROVISIONAMIENTO: {
    COLA: (p: { status?: number; provider?: string; take?: number }) => {
      const s = new URLSearchParams();
      if (p.status != null) s.set("status", String(p.status));
      if (p.provider) s.set("provider", p.provider);
      if (p.take) s.set("take", String(p.take));
      const q = s.toString();
      return `/cola${q ? `?${q}` : ""}`;
    },
    BITACORA: (p: { subscriptionId?: number; provider?: string; take?: number }) => {
      const s = new URLSearchParams();
      if (p.subscriptionId != null) s.set("subscriptionId", String(p.subscriptionId));
      if (p.provider) s.set("provider", p.provider);
      if (p.take) s.set("take", String(p.take));
      const q = s.toString();
      return `/bitacora${q ? `?${q}` : ""}`;
    },
    HECHO: (jobId: number) => `/tareas/${jobId}/hecho`,
    REINTENTAR: (jobId: number) => `/tareas/${jobId}/reintentar`,
    PROCESAR: (jobId: number) => `/tareas/${jobId}/procesar`,
    CICLO: "/ciclo",
  },
  PRODUCTOS: {
    LIST: "",
    CREATE: "",
    UPDATE: (id: number) => `/${id}`,
    SET_REGIMES: (id: number) => `/${id}/regimes`,
    DELETE: (id: number) => `/${id}`,
  },
  DISCOUNT_CODES: {
    LIST: "",
    LOOKUPS: "/lookups",
    CREATE: "",
    UPDATE: (id: number) => `/${id}`,
    /** Bitácora de autorizaciones de códigos fuera de tope (auditoría). */
    AUTHORIZATIONS: "/authorizations",
  },
  // Comisiones. apiType "commissions" (Procedures)
  COMMISSIONS: {
    MY_SUMMARY: (period: string) => `/my-summary?period=${encodeURIComponent(period)}`,
    MY_OPERATIONS: (period: string) => `/my-operations?period=${encodeURIComponent(period)}`,
    TEAM_SUMMARY: (period: string) => `/team-summary?period=${encodeURIComponent(period)}`,
    // Recalcula las metas dinámicas de los gerentes (Regla 10). Claim Admin.RunCommissionClose.
    RECALC_GOALS: (period: string) => `/goals/recalculate?period=${encodeURIComponent(period)}`,
  },
  // Preferencias de notificación del usuario autenticado. apiType "notification_prefs" (Procedures)
  NOTIFICATION_PREFS: {
    INFO: "/info",
  },
  // Asignaciones de venta. apiType "assignments" (Procedures)
  ASSIGNMENTS: {
    UNASSIGNED: "/unassigned",
    REQUESTS: "/requests",
    APPROVE: (id: number) => `/requests/${id}/approve`,
    REJECT: (id: number) => `/requests/${id}/reject`,
    /** Retira una solicitud PENDIENTE (solo quien la creó). */
    CANCEL: (id: number) => `/requests/${id}/cancel`,
  },
  ROLES: {
    LIST: "/roles-list",
    GET: (roleId: string) => `/roles/${encodeURIComponent(roleId)}`,
    /** Usuarios que tienen asignado un rol (con flag de rol activo/por defecto). */
    USERS: (roleId: string) => `/${encodeURIComponent(roleId)}/users`,
    CREATE: "/roles",
    UPDATE: "/roles",
    DELETE: (roleId: string) => `/roles/${encodeURIComponent(roleId)}`,
    CLAIMS_CATALOG: "/claims-catalog",
  },
  TAXPAYERS: {
    ROOT: "",
    GET: (id: string) => `/${id}`,
    GET_BY_RFC: (rfc: string) => `/2/taxpayer?rfc=${encodeURIComponent(rfc)}`,
    UPDATECIEC: "/updateCiec",
    VALIDATE_CIEC: "/validate-ciec",
    // Actividades económicas por régimen (matriz de la última CSF). apiType "taxpayers"
    REGIME_ACTIVITIES: (rfc: string) => `/regime-activities?rfc=${encodeURIComponent(rfc)}`,
    REGIME_ACTIVITY_ACTIVATE: (rfc: string, regimeId: number, activityId: number) =>
      `/regime-activities/activate?rfc=${encodeURIComponent(rfc)}&regimeId=${regimeId}&activityId=${activityId}`,
    REGIME_ACTIVITY_DEACTIVATE: (rfc: string, regimeId: number, activityId: number) =>
      `/regime-activities/deactivate?rfc=${encodeURIComponent(rfc)}&regimeId=${regimeId}&activityId=${activityId}`,
    // Regímenes dados de baja: actividades asignadas, sugeridas por IDC y catálogo completo. PUT reemplaza
    // las actividades de UNA liga (taxPayerTaxRegimeId). apiType "taxpayers"
    REGIME_ACTIVITIES_INACTIVE: (rfc: string) => `/regime-activities/inactive?rfc=${encodeURIComponent(rfc)}`,
    REGIME_ACTIVITIES_INACTIVE_UPDATE: (rfc: string, taxPayerTaxRegimeId: number) =>
      `/regime-activities/inactive?rfc=${encodeURIComponent(rfc)}&taxPayerTaxRegimeId=${taxPayerTaxRegimeId}`,
    // Bandeja global del Gerente de Operaciones (claim Operaciones.ReadActividadesPendientes).
    // kind: 0 todos, 1 regímenes sin actividades, 2 CSF sin asignar, 3 IDC sin asignar. apiType "taxpayers"
    REGIME_ACTIVITIES_PENDING: (params: { rfc?: string; kind?: number; skip?: number; take?: number }) => {
      const qs = new URLSearchParams()
      if (params.rfc) qs.set("rfc", params.rfc)
      if (params.kind) qs.set("kind", String(params.kind))
      qs.set("skip", String(params.skip ?? 0))
      qs.set("take", String(params.take ?? 50))
      return `/regime-activities/pending?${qs.toString()}`
    },
    // Crea contribuyente para cualquier régimen (no limitado a 605); valida CIEC sin
    // descargar constancia, régimen/razón social se completan async. apiType "taxpayers"
    CREATE_BY_CIEC: "/create-by-ciec",
    // Registra solo el RFC (sin CIEC, e.firma ni constancia) para comprar los trámites que se venden sin
    // acceso al SAT (cita en el SAT, cambio de domicilio, sellos). No encola robots. apiType "taxpayers"
    CREATE_WITHOUT_SAT: "/create-without-sat",
    // Crea (o reutiliza) contribuyente por RFC y persiste su e.Firma. apiType "taxpayers"
    CREATE_BY_EFIRMA: "/create-by-efirma",
    AVAILABLE_RFCS: "/available-rfcs",
    // Constancia de situación fiscal subida por el cliente (PDF, multipart: rfc + file) cuando el
    // SAT no responde. apiType "taxpayers" (Identity, con /SQLServer).
    UPLOAD_TAX_CERTIFICATE: "/uploadTaxCertificate",
    // Backoffice: el vendedor/gerente sube la constancia de un contribuyente ajeno (multipart: file).
    UPLOAD_TAX_CERTIFICATE_STAFF: (taxpayerId: number) => `/${taxpayerId}/uploadTaxCertificate`,
    // Baja del contribuyente (ARCO) desde el expediente. Contador.DeactivateTaxpayer; Hard además
    // Admin.HardDeleteTaxpayer. apiType "taxpayers"
    DEACTIVATION_PREVIEW: (taxpayerId: number) => `/${taxpayerId}/deactivation-preview`,
    DEACTIVATE: (taxpayerId: number) => `/${taxpayerId}/deactivate`,
    DEACTIVATION_REASONS: "/deactivation-reasons",
    // Credenciales del contribuyente (tab Credenciales del expediente). apiType "taxpayers"
    SAT_PASSWORD: (rfc: string) => `/sat-password?rfc=${encodeURIComponent(rfc)}`,
    // El personal confirma quién es antes de leer una CIEC o una e.firma. apiType "taxpayers"
    CREDENTIAL_EMAIL_CODE: "/credential-access/email-code",
    CREDENTIAL_VERIFY: "/credential-access/verify",
    RFC_STATUS: (rfc: string) => `/rfc-status?rfc=${encodeURIComponent(rfc)}`,
    COMPLIANCE_OPINION: (rfc: string) =>
      `/compliance-opinion?rfc=${encodeURIComponent(rfc)}`,
    TAX_CERTIFICATE: (rfc: string) =>
      `/taxcertificate?rfc=${encodeURIComponent(rfc)}`,
  },
  METADATA: {
    COMPLIANCE_OPINION: (rfc: string) =>
      `/compliance-opinion/metadata?rfc=${encodeURIComponent(rfc)}`,
    TAX_CERTIFICATE: (rfc: string) =>
      `/taxcertificate/metadata?rfc=${encodeURIComponent(rfc)}`,
  },
  REPORTS: {
    MONTHLY_INCOME: "/monthly-income",
    MONTHLY_BILLS: "/monthly-bills",
    ISSUED_INVOICES: "/issued-invoices",
    ACTIVE_CLIENTS: "/active-clients",
  },
  DECLARATIONS_OPS: {
    // apiType "declarations_reports" · GET. Todos los filtros son opcionales y
    // combinables. OJO: devuelve un array pelón, no PagedResult (sin total).
    // regimeId = Id de Users.TaxRegimes; periodValueId = Catalogs.Period
    // (101-112 mensual, 201-206 bimestral, 501 anual).
    // `consulta`: ruta espejo de solo lectura (claim Contador.ConsultaDeclaraciones),
    // para perfiles que ven el módulo sin tener Contador.ReadDeclaraciones.
    LIST: (params: {
      rfc?: string
      regimeId?: number
      year?: number
      periodValueId?: number
      statusId?: number
      skip?: number
      take?: number
      consulta?: boolean
      /** AspNetUsers.SystemOriginId del cliente (2 = godin). */
      origins?: number[]
    }) => {
      const qs = new URLSearchParams()
      if (params.rfc) qs.set("rfc", params.rfc)
      if (params.origins?.length) qs.set("origins", params.origins.join(","))
      if (params.regimeId) qs.set("regimeId", String(params.regimeId))
      if (params.year) qs.set("year", String(params.year))
      if (params.periodValueId) qs.set("periodValueId", String(params.periodValueId))
      if (params.statusId) qs.set("statusId", String(params.statusId))
      qs.set("skip", String(params.skip ?? 0))
      qs.set("take", String(params.take ?? 100))
      return `${params.consulta ? "/consulta" : ""}?${qs.toString()}`
    },
    // GET declarations_reports — panel del contador (cartera, periodo y CIEC).
    CONTADOR_DASHBOARD: (year: number, month: number) =>
      `/contador-dashboard?year=${year}&month=${month}`,
    // GET declarations_reports — equipo de operaciones (pool de contadores + carga del periodo).
    EQUIPO_OPERACIONES: (year: number, month: number) =>
      `/equipo-operaciones?year=${year}&month=${month}`,
    // GET declarations_reports — panel de gerencia contable (área + desglose).
    GERENCIA_CONTABLE_DASHBOARD: (year: number, month: number, accountantUserId?: string) =>
      `/gerencia-contable-dashboard?year=${year}&month=${month}${accountantUserId ? `&accountantUserId=${encodeURIComponent(accountantUserId)}` : ""}`,
    CALCULATIONS: (declarationId: number, consulta = false) =>
      `/${declarationId}${consulta ? "/consulta" : ""}/calculations`,
    // Facturas del periodo + su clasificación. Devuelve PagedResult.
    // Filtros opcionales y combinables; omitirlos = "todos". El backend filtra
    // dentro del IQueryable, así que `total` ya viene filtrado.
    // invoiceTypeId: 1 Ingreso, 2 Egreso, 3 Traslado, 4 Pago, 5 Nómina
    // (fuera de 1-5 el backend responde INVALID_REQUEST).
    // `sortBy`/`sortDir`: lista blanca del backend (invoiceDate|total, asc|desc);
    // default invoiceDate/asc reproduce el orden anterior. `includeConcepts=true`
    // llena `conceptos` (detalle completo); sin el flag viaja `null`.
    // `esRetencion`: null/omitido = todos, true = solo constancias, false = solo
    // CFDI normales. La pantalla manda false en la sub-pestaña de normales para
    // que `total` y las páginas sean las de ESE universo (las constancias tienen
    // su propio EP, RETENCIONES).
    INVOICES: (params: {
      declarationId: number
      isIssued?: boolean
      invoiceTypeId?: number
      clasificada?: boolean
      deduccionPersonal?: boolean
      skip?: number
      take?: number
      sortBy?: "invoiceDate" | "total"
      sortDir?: "asc" | "desc"
      includeConcepts?: boolean
      esRetencion?: boolean
      consulta?: boolean
      /**
       * `false` = el back omite `totales`/`cuadre` (responde null) y solo manda
       * `total` y las filas. Solo se manda cuando es false: omitido = true en el
       * back, y un back viejo ignora el parámetro.
       */
      includeTotals?: boolean
    }) => {
      const qs = new URLSearchParams()
      if (params.isIssued != null) qs.set("isIssued", String(params.isIssued))
      if (params.invoiceTypeId != null) qs.set("invoiceTypeId", String(params.invoiceTypeId))
      if (params.clasificada != null) qs.set("clasificada", String(params.clasificada))
      if (params.deduccionPersonal) qs.set("deduccionPersonal", "true")
      qs.set("skip", String(params.skip ?? 0))
      qs.set("take", String(params.take ?? 100))
      if (params.sortBy) qs.set("sortBy", params.sortBy)
      if (params.sortDir) qs.set("sortDir", params.sortDir)
      if (params.includeConcepts) qs.set("includeConcepts", "true")
      if (params.esRetencion != null) qs.set("esRetencion", String(params.esRetencion))
      if (params.includeTotals === false) qs.set("includeTotals", "false")
      return `/${params.declarationId}${params.consulta ? "/consulta" : ""}/invoices?${qs.toString()}`
    },
    // GET declarations_reports. Ingresos capturados a mano (sin CFDI), sin paginar.
    MANUAL_INCOMES: (declarationId: number, consulta = false) =>
      `/${declarationId}${consulta ? "/consulta" : ""}/manual-incomes`,
    // GET declarations_reports. URL SAS de solo lectura (10 min) al XML del CFDI en el Blob, para
    // abrirlo desde la pestaña Comprobantes. Se pide en cada clic: no cachear la URL.
    INVOICE_XML_URL: (params: { declarationId: number; invoiceId: number; consulta?: boolean }) =>
      `/${params.declarationId}${params.consulta ? "/consulta" : ""}/invoices/${params.invoiceId}/xml-url`,
    // GET declarations_reports. Detalle deserializado de un complemento del CFDI (ecc11/ecc12, nómina);
    // {typeCode} = `code` de Complements[] en la lista de comprobantes.
    INVOICE_COMPLEMENT: (params: { declarationId: number; invoiceId: number; typeCode: string; consulta?: boolean }) =>
      `/${params.declarationId}${params.consulta ? "/consulta" : ""}/invoices/${params.invoiceId}/complements/${encodeURIComponent(params.typeCode)}`,
    // SOLO las constancias de retención del periodo, paginadas sobre su propio
    // universo. Misma forma de respuesta que INVOICES (PagedResult) con
    // esRetencion/totalRetenido/retenciones ya poblados.
    // No acepta invoiceTypeId: los CFDI de retención no tienen TipoDeComprobante
    // y filtrar por tipo vaciaba la lista.
    INVOICES_RETENCIONES: (params: {
      declarationId: number
      isIssued?: boolean
      clasificada?: boolean
      skip?: number
      take?: number
      sortBy?: "invoiceDate" | "total"
      sortDir?: "asc" | "desc"
      consulta?: boolean
      /** Igual que en INVOICES: solo viaja cuando es false. */
      includeTotals?: boolean
    }) => {
      const qs = new URLSearchParams()
      if (params.isIssued != null) qs.set("isIssued", String(params.isIssued))
      if (params.clasificada != null) qs.set("clasificada", String(params.clasificada))
      qs.set("skip", String(params.skip ?? 0))
      qs.set("take", String(params.take ?? 100))
      if (params.sortBy) qs.set("sortBy", params.sortBy)
      if (params.sortDir) qs.set("sortDir", params.sortDir)
      if (params.includeTotals === false) qs.set("includeTotals", "false")
      return `/${params.declarationId}${params.consulta ? "/consulta" : ""}/invoices/retenciones?${qs.toString()}`
    },
    GENERAL: (declarationId: number, consulta = false) =>
      `/${declarationId}${consulta ? "/consulta" : ""}/general`,
    // Igual que GENERAL pero bajo el claim Comercial.ReadPredeclaracion (SAC /
    // Renovaciones): reporte de predeclaracion en solo lectura. Misma respuesta.
    PREDECLARACION: (declarationId: number) => `/${declarationId}/predeclaracion`,
    // apiType "declarations_reports" · GET. Bitácora de cambios de estatus
    // (`DeclarationLog`). Devuelve un ARRAY plano (NO PagedResult), changedAt DESC.
    // `consulta`: ruta espejo (claim Contador.ConsultaDeclaraciones) acotada a una
    // declaración — la usa el banner de rechazo para el perfil de solo consulta (SAC).
    LOGS: (declarationId: number, skip = 0, take = 100, consulta = false) =>
      `${consulta ? "/consulta" : ""}/logs?declarationId=${declarationId}&skip=${skip}&take=${take}`,
  },
  // Controller nuevo de Procedures (`api/declarations`, plural). apiType
  // "declarations_procedures". Policy Contador.UpdateDeclaracionEstatus.
  DECLARATIONS_PROCEDURES: {
    // POST · body opcional `{ note?: string }`. 9|10|11|15|17 -> 9 + correo (best-effort).
    RESEND_TO_CLIENT: (declarationId: number) => `/${declarationId}/resend-to-client`,
    // POST · body `{ reason: string }` (obligatorio, máx. 500). 3|9|11 -> 17 Reabierta.
    // Sin correo: el motivo solo va a la bitácora y el cliente nunca lo ve.
    REOPEN: (declarationId: number) => `/${declarationId}/reopen`,
    // GET · solo lectura. Devuelve `{ url, token }` del reporte del cliente.
    REPORT_LINK: (declarationId: number) => `/${declarationId}/report-link`,
  },
  // Declaraciones anuales compradas (Procedures `api/annual-declarations`). apiType
  // "annual_declarations". Policy Contador.ReadTramites.
  ANNUAL_DECLARATIONS: {
    LIST: (q: {
      year?: number;
      statusId?: number;
      accountantUserId?: string;
      search?: string;
      skip?: number;
      take?: number;
    } = {}) => {
      const p = new URLSearchParams();
      if (q.year) p.set("year", String(q.year));
      if (q.statusId) p.set("statusId", String(q.statusId));
      if (q.accountantUserId) p.set("accountantUserId", q.accountantUserId);
      if (q.search) p.set("search", q.search);
      p.set("skip", String(q.skip ?? 0));
      p.set("take", String(q.take ?? 50));
      return `?${p.toString()}`;
    },
    // POST multipart · `file` (PDF) y `notes` opcional. Marca Presentada.
    DOCUMENT: (procedureId: number) => `/${procedureId}/document`,
  },
  SALES_OPS: {
    PROCEDURES: (skip = 0, take = 500) =>
      `/procedures?skip=${skip}&take=${take}`,
    SUMMARY: (skip = 0, take = 100, rfc?: string, status?: number) =>
      `/summary?skip=${skip}&take=${take}${rfc ? `&rfc=${encodeURIComponent(rfc)}` : ""}${status ? `&status=${status}` : ""}`,
    // GET sales_reports — trazabilidad Stripe de una venta (policy Contador.ReadVentas).
    DETAIL: (saleId: number) => `/detail/${saleId}`,
    // GET sales_reports — ventas pagadas sin activar (plan sin régimen / sin declaraciones), con
    // el motivo derivado. Pantalla "Ventas por activar" (spec-ventas-por-activar).
    POR_ACTIVAR: (skip = 0, take = 100, search?: string, queFalta?: string) =>
      `/por-activar?skip=${skip}&take=${take}${search ? `&search=${encodeURIComponent(search)}` : ""}${queFalta ? `&queFalta=${encodeURIComponent(queFalta)}` : ""}`,
    // GET sales_reports — ligas de pago emitidas desde el backoffice con estado derivado
    // (Vigente · Vencida · Pagada · Cancelada). Pestaña "Ligas de pago" de Ventas por activar.
    LIGAS_PAGO: (skip = 0, take = 100, search?: string, estado?: string, soloMias = false) =>
      `/ligas-pago?skip=${skip}&take=${take}${search ? `&search=${encodeURIComponent(search)}` : ""}${estado ? `&estado=${encodeURIComponent(estado)}` : ""}${soloMias ? "&soloMias=true" : ""}`,
    // GET sales_reports — planes por vencer en los próximos `dias`.
    UPCOMING_RENEWALS: (
      skip = 0,
      take = 100,
      dias = 30,
      tipo?: "subscription" | "one_time",
      rfc?: string,
      incluirVencidas = false,
    ) =>
      `/upcoming-renewals?skip=${skip}&take=${take}&dias=${dias}${tipo ? `&tipo=${tipo}` : ""}${rfc ? `&rfc=${encodeURIComponent(rfc)}` : ""
      }${incluirVencidas ? "&incluirVencidas=true" : ""}`,
    // GET sales_reports — reporte de cobertura de renovaciones por régimen (vista Declarations.vw_RenovacionesCobertura).
    COVERAGE_RENEWALS: (
      margen?: number,
      regimen?: string,
      search?: string,
      skip = 0,
      take = 1000,
    ) => {
      const qs = new URLSearchParams()
      if (margen !== undefined && margen !== null) qs.set("margen", String(margen))
      if (regimen) qs.set("regimen", regimen)
      if (search) qs.set("search", search)
      qs.set("skip", String(skip))
      qs.set("take", String(take))
      return `/coverage-renewals?${qs.toString()}`
    },
    // GET sales_reports — exportar reporte de cobertura de renovaciones en Excel .xlsx
    EXPORT_COVERAGE_RENEWALS: (
      margen?: number,
      regimen?: string,
      search?: string,
    ) => {
      const qs = new URLSearchParams()
      if (margen !== undefined && margen !== null) qs.set("margen", String(margen))
      if (regimen) qs.set("regimen", regimen)
      if (search) qs.set("search", search)
      return `/export-coverage-renewals?${qs.toString()}`
    },
  },
  TAXPAYERS_OPS: {
    // regimeId es el Id interno de Users.TaxRegimes (p.ej. 18), NO el código SAT (625).
    // minSales: mínimo de ventas pagadas (StatusSaleId=2 con referencia de Stripe).
    // En LIST, minSales=1 ya filtra a los que compraron alguna vez; en
    // WITH_PAID_SALES y MY_CLIENTS el mínimo implícito ya es 1, así que sólo
    // tiene efecto con 2 o más.
    LIST: (skip = 0, take = 100, rfc?: string, regimeId?: number, minSales?: number) =>
      `?skip=${skip}&take=${take}${rfc ? `&rfc=${encodeURIComponent(rfc)}` : ""}${regimeId ? `&regimeId=${regimeId}` : ""
      }${minSales ? `&minSales=${minSales}` : ""}`,
    // origins: AspNetUsers.SystemOriginId (2 = godin), CSV; ausente = todos los orígenes.
    WITH_PAID_SALES: (skip = 0, take = 100, rfc?: string, minSales?: number, origins?: number[]) =>
      `/with-paid-sales?skip=${skip}&take=${take}${rfc ? `&rfc=${encodeURIComponent(rfc)}` : ""}${minSales ? `&minSales=${minSales}` : ""}${origins?.length ? `&origins=${origins.join(",")}` : ""}`,
    // Excel del padrón de contribuyentes, mismos filtros que LIST, sin paginar.
    LIST_EXPORT: (rfc?: string, regimeId?: number, minSales?: number) => {
      const qs = new URLSearchParams()
      if (rfc) qs.set("rfc", rfc)
      if (regimeId) qs.set("regimeId", String(regimeId))
      if (minSales) qs.set("minSales", String(minSales))
      const s = qs.toString()
      return `/export${s ? `?${s}` : ""}`
    },
    // Excel del padrón de clientes con compras, mismos filtros que WITH_PAID_SALES, sin paginar.
    WITH_PAID_SALES_EXPORT: (rfc?: string, minSales?: number, origins?: number[]) => {
      const qs = new URLSearchParams()
      if (rfc) qs.set("rfc", rfc)
      if (minSales) qs.set("minSales", String(minSales))
      if (origins?.length) qs.set("origins", origins.join(","))
      const s = qs.toString()
      return `/with-paid-sales/export${s ? `?${s}` : ""}`
    },
    MY_CLIENTS: (skip = 0, take = 100, rfc?: string, accountantUserId?: string, minSales?: number) =>
      `/my-clients?skip=${skip}&take=${take}${rfc ? `&rfc=${encodeURIComponent(rfc)}` : ""}${accountantUserId ? `&accountantUserId=${encodeURIComponent(accountantUserId)}` : ""
      }${minSales ? `&minSales=${minSales}` : ""}`,
    // Expediente del cliente (gerencia comercial): resumen + equipo + productos + periodos.
    EXPEDIENTE: (taxpayerId: number) => `/${taxpayerId}/expediente`,
  },
  // GET users_reports — padrón de cuentas registradas (solo requiere token).
  USERS_OPS: {
    LIST: (
      skip = 0,
      take = 100,
      search?: string,
      role?: string,
      emailConfirmed?: boolean,
      estatus?: string,
      roleExclusive?: boolean,
      origins?: string,
    ) =>
      `?skip=${skip}&take=${take}${search ? `&search=${encodeURIComponent(search)}` : ""}${role ? `&role=${encodeURIComponent(role)}` : ""
      }${emailConfirmed === undefined ? "" : `&emailConfirmed=${emailConfirmed}`}${estatus ? `&estatus=${encodeURIComponent(estatus)}` : ""}${roleExclusive ? "&roleExclusive=true" : ""}${origins ? `&origins=${encodeURIComponent(origins)}` : ""}`,
    // GET users_reports — Excel del padrón con los mismos filtros que LIST (sin paginar).
    EXPORT: (
      search?: string,
      role?: string,
      emailConfirmed?: boolean,
      estatus?: string,
      roleExclusive?: boolean,
      origins?: string,
    ) => {
      const qs = new URLSearchParams()
      if (search) qs.set("search", search)
      if (role) qs.set("role", role)
      if (emailConfirmed !== undefined) qs.set("emailConfirmed", String(emailConfirmed))
      if (estatus) qs.set("estatus", estatus)
      if (roleExclusive) qs.set("roleExclusive", "true")
      if (origins) qs.set("origins", origins)
      const s = qs.toString()
      return `/export${s ? `?${s}` : ""}`
    },
    // GET users_reports — panel comercial: embudo, altas recientes y clientes con RFC.
    SELLER_DASHBOARD: "/seller-dashboard",
  },
  ACCOUNTANT_ASSIGNMENTS: {
    GET: (taxpayerId: number) => `/${taxpayerId}`,
    REASSIGN: "/reassign",
    BY_RFC: (rfc: string) => `/by-rfc?rfc=${encodeURIComponent(rfc)}`,
  },
  SALES: {
    PAYMENTS: (rfc: string, page = 1, pageSize = 20) =>
      `/payments?rfc=${encodeURIComponent(rfc)}&page=${page}&pageSize=${pageSize}`,
    // GET sales_procedures — instrucciones de pago (SPEI/OXXO) de una venta Open.
    PAYMENT_INSTRUCTIONS: (saleId: number) => `/payments/${saleId}/payment-instructions`,
    // sales_procedures — modo secuencial 612: elección definitiva "esperar" / "de golpe" tras comprar.
    // POST registra la elección (409 = ya elegida); GET lista las pendientes del usuario.
    REGULARIZATION_CHOICE: "/regularization-choice",
    REGULARIZATION_CHOICE_PENDING: "/regularization-choice/pending",
  },
  // GET classification_rules_admin — overrides de deducibilidad forzada (solo lectura, rol Admin).
  CLASSIFICATION_RULES_ADMIN: {
    DEDUCTIBILITY_OVERRIDES: (activityId?: number, rfc?: string, page = 1, pageSize = 20) =>
      `/deductibility-overrides?page=${page}&pageSize=${pageSize}${activityId ? `&activityId=${activityId}` : ""}${rfc ? `&rfc=${encodeURIComponent(rfc)}` : ""}`,
  },
  // Diagnóstico fiscal bajo demanda (apiType "diagnostico", Identity, sin /SQLServer).
  // Cliente: rfc del propio JWT, máx 1 corrida/día. Vendedor: por taxpayerId, cooldown 6h.
  DIAGNOSTICO: {
    RUN_CLIENTE: (rfc: string) => `/cliente?rfc=${encodeURIComponent(rfc)}`,
    CAN_RUN_CLIENTE: (rfc: string) => `/cliente/puede-ejecutar?rfc=${encodeURIComponent(rfc)}`,
    // ¿Terminó el diagnóstico del propio cliente? Candado de compra: sin terminar solo trámites.
    ESTADO_CLIENTE: (rfc: string) => `/cliente/estado?rfc=${encodeURIComponent(rfc)}`,
    // Pasos del diagnóstico (credenciales, constancia, opinión, declaraciones, compra) para el
    // modal "i" de Diagnóstico y la redirección después del login.
    PASOS_CLIENTE: (rfc: string) => `/cliente/pasos?rfc=${encodeURIComponent(rfc)}`,
    RUN_VENDEDOR: (taxpayerId: number) => `/vendedor/${taxpayerId}`,
    CAN_RUN_VENDEDOR: (taxpayerId: number) => `/vendedor/puede-ejecutar/${taxpayerId}`,
    // Declaraciones pendientes (13/14) que el diagnóstico encontró — backoffice.
    RESULTADO_VENDEDOR: (taxpayerId: number) => `/vendedor/resultado/${taxpayerId}`,
    // Historial de corridas (quién, cuándo, cómo terminó) — backoffice.
    HISTORIAL_VENDEDOR: (taxpayerId: number) => `/vendedor/historial/${taxpayerId}`,
    // Actividad de robots SAT (constancia/evaluación/decl-*): qué se ejecutó y en qué
    // paso va — incluye el trabajo del onboarding, que el historial no registra.
    ACTIVIDAD_VENDEDOR: (taxpayerId: number) => `/vendedor/actividad/${taxpayerId}`,
    // Lo mismo para el propio cliente + estado de su espera al SAT (cuenta regresiva de
    // Csf:MaxWaitMinutes y si ya puede subir su constancia). La pantalla de bloqueo lo sondea.
    ACTIVIDAD_CLIENTE: (rfc: string) => `/cliente/actividad?rfc=${encodeURIComponent(rfc)}`,
    // Backoffice: mismo estado de espera/constancia, por taxpayerId (tab Diagnóstico del expediente).
    CONSTANCIA_ESTADO_VENDEDOR: (taxpayerId: number) => `/vendedor/constancia-estado/${taxpayerId}`,
  },
  DECLARATION: {
    FISCAL_SCORE: (rfc: string) => `/fiscal-score?rfc=${encodeURIComponent(rfc)}`,
    REGULARIZATIONS: (rfc: string) => `/regularizations?rfc=${encodeURIComponent(rfc)}`,
    FUTURE_PLAN: (rfc: string) => `/future-plan?rfc=${encodeURIComponent(rfc)}`,
    ANNUALS: (rfc: string) => `/annuals?rfc=${encodeURIComponent(rfc)}`,
    ALL: (rfc: string) => `/all?rfc=${encodeURIComponent(rfc)}`,
    // Vista del cliente (backoffice, claim Gerencia.VistaCliente): el mismo /all que ve el
    // cliente, pedido por un gerente para un contribuyente ajeno. Solo lectura.
    ALL_ESPEJO: (taxpayerId: number) => `/espejo/${taxpayerId}/all`,
    // Pestañas del detalle: Normal + cada complementaria del periodo de la declaración.
    FILINGS: (declarationId: number) => `/${declarationId}/filings`,
    FILINGS_ESPEJO: (taxpayerId: number, declarationId: number) =>
      `/espejo/${taxpayerId}/${declarationId}/filings`,
    // Modal "Datos del SAT": lo leído de acuse / línea de captura / recibo bancario.
    SAT_READING: (declarationId: number) => `/${declarationId}/sat-reading`,
    SAT_READING_ESPEJO: (taxpayerId: number, declarationId: number) =>
      `/espejo/${taxpayerId}/${declarationId}/sat-reading`,
    COMMENTS: (declarationId: number) => `/${declarationId}/comments`,
    COMMENTS_READ: (declarationId: number) => `/${declarationId}/comments/read`,
    RECALCULATE: "/recalculate",
    // GET solo lectura: ¿el contador puede correr el Recalcular completo de esta declaración? (límite por Claude)
    RECALCULATE_CAN_RUN: (declarationId: number) =>
      `/recalculate/puede-ejecutar?declarationId=${declarationId}`,
    THIRD_PARTY_INVOICES: (declarationId: number) =>
      `/${declarationId}/third-party-invoices`,
    THIRD_PARTY_INVOICE: (declarationId: number, invoiceId: number) =>
      `/${declarationId}/third-party-invoices/${invoiceId}`,
    MANUAL_INCOMES: (declarationId: number) => `/${declarationId}/manual-incomes`,
    MANUAL_INCOME: (declarationId: number, id: number) => `/${declarationId}/manual-incomes/${id}`,
    // Un CFDI, un régimen: asigna la factura al régimen de la declaración.
    ASSIGN_INVOICE_REGIME: (declarationId: number, invoiceId: number) =>
      `/${declarationId}/invoices/${invoiceId}/assign-regime`,
    ISSUED_INVOICES_DECLARATION: (p: DeclarationPeriodInvoicesParams) =>
      `/issued-invoices-declaration${periodInvoicesQuery(p)}`,
    RECEIVED_INVOICES_DECLARATION: (p: DeclarationPeriodInvoicesParams) =>
      `/received-invoices-declaration${periodInvoicesQuery(p)}`,
    CLIENT_INVOICES: (declarationId: number) =>
      `/client-invoices?declarationId=${declarationId}`,
    // Descarga de archivos SAT bajo demanda (contador, detalle de declaración). Mensual + periodo
    // pasado + CIEC válida + máx 1/día calendario MX. GET = puede-ejecutar (no dispara nada).
    DOWNLOAD_FILES_CAN_RUN: (declarationId: number) =>
      `/download-files/puede-ejecutar?declarationId=${declarationId}`,
    DOWNLOAD_FILES_RUN: (declarationId: number) =>
      `/download-files?declarationId=${declarationId}`,
    // Estatus de los 4 combos de descarga SAT del periodo de la declaración. 1 = completo,
    // 0 = pendiente. "Completo" NO es "existe una descarga": es cobertura por unión de rangos
    // hasta el día 6 del mes siguiente. Ver, en el repo backend,
    // ContaboxPro.Backend.Procedures/Features/Declarations/DownloadFiles/PeriodDownloadStatus.md
    DOWNLOAD_FILES_PERIOD_STATUS: (declarationId: number) =>
      `/download-files/estatus-periodo?declarationId=${declarationId}`,
    DECLARATION_TAXPAYERS: (p: TaxpayerGroupsQuery = {}) =>
      `/declaration-taxpayers${taxpayerGroupsQuery(p)}`,
    REGULARIZATION_TAXPAYERS: (p: TaxpayerGroupsQuery = {}) =>
      `/regularization-taxpayers${taxpayerGroupsQuery({ ...p, onlyUpcoming: undefined })}`,
    DECLARATIONS_BY_TAXPAYER: (p: TaxpayerPurchasesQuery = {}) =>
      `/declarations-by-taxpayer${taxpayerPurchasesQuery(p)}`,
    // Nivel 2 de regularizaciones: nunca aceptó filtros de periodo (ni el `>=` viejo ni los nuevos).
    REGULARIZATIONS_BY_TAXPAYER: (p: TaxpayerPurchasesQuery = {}) =>
      `/regularizations-by-taxpayer${taxpayerPurchasesQuery({
        ...p,
        onlyUpcoming: undefined,
        upcomingExact: undefined,
        periodYear: undefined,
        periodMonth: undefined,
      })}`,
    UPLOAD_DOCUMENT: (declarationId: number) => `/${declarationId}/upload-document`,
    // Comprobante de pago a mano (multipart, campo `file`): para periodos ≤2024 que el SAT no deja consultar. No cambia
    // el estatus; marca la declaración como pagada y destraba la cadena del modo secuencial 612.
    // Policy Contador.UpdateDeclaracionEstatus.
    PAYMENT_RECEIPT: (declarationId: number) => `/${declarationId}/payment-receipt`,
    // Presentación autorizada (GO, claim Operaciones.ForcePostDeclaration): encola en su cola de
    // posteo aunque no cumpla pago/descargas/historial. El autorizador es el usuario del token.
    FORCE_POST: (declarationId: number) => `/${declarationId}/force-post`,
    DOCUMENTS: (declarationId: number) => `/${declarationId}/documents`,
    // GET declaration (Procedures). Policy Contador.ReadDeclaraciones. Responde el
    // .xlsx binario; sin resultados el back manda 400 con errorCode EXPORT_NO_RESULTS.
    EXPORT_REPORT: (p: ExportDeclarationsReportQuery = {}) => exportReportQuery(p),
  },
  DECLARATION_REPORT: {
    REPORT: (token: string) => `/report?t=${encodeURIComponent(token)}`,
    AUTHORIZE: "/authorize",
    COMMENT: "/comment",
    // Mismo reporte para el cliente ya autenticado: la credencial es el JWT y el
    // identificador la declaracion, no el token del correo.
    MY: (declarationId: number) => `/my/${declarationId}`,
    MY_AUTHORIZE: (declarationId: number) => `/my/${declarationId}/authorize`,
    MY_COMMENT: (declarationId: number) => `/my/${declarationId}/comment`,
  },
  // apiType "payment_link" (Procedures). REDEEM es [AllowAnonymous] · GET.
  PAYMENT_LINK: {
    REDEEM: (token: string) => `/redeem?t=${encodeURIComponent(token)}`,
  },
  VAULT: {
    ISSUED_COUNT: (rfc: string, email: string) =>
      `/issued-count?rfc=${encodeURIComponent(rfc)}&email=${encodeURIComponent(email)}`,
    RECEIVED_COUNT: (rfc: string, email: string) =>
      `/received-count?rfc=${encodeURIComponent(rfc)}&email=${encodeURIComponent(email)}`,
    TOTAL_INCOME: (rfc: string, email: string, year: number) =>
      `/total-income?rfc=${encodeURIComponent(rfc)}&email=${encodeURIComponent(email)}&year=${year}`,
    TOTAL_EXPENSES: (rfc: string, email: string, year: number) =>
      `/total-expenses?rfc=${encodeURIComponent(rfc)}&email=${encodeURIComponent(email)}&year=${year}`,
    ISSUED_INVOICES: (rfc: string, email: string) =>
      `/issued-invoices?rfc=${encodeURIComponent(rfc)}&email=${encodeURIComponent(email)}`,
    RECEIVED_INVOICES: (rfc: string, email: string) =>
      `/received-invoices?rfc=${encodeURIComponent(rfc)}&email=${encodeURIComponent(email)}`,
  },
  CFDI: {
    INVOICE_PDF: (id: string) => `/invoice-pdf?IdInvoice=${encodeURIComponent(id)}`,
    INVOICE_XML: (id: string) => `/invoice-xml?IdInvoice=${encodeURIComponent(id)}`,
    EXPENSE_PDF: (id: string) => `/expense-pdf?IdExpense=${encodeURIComponent(id)}`,
    EXPENSE_XML: (id: string) => `/expense-xml?IdExpense=${encodeURIComponent(id)}`,
  },
  CATALOGS: {
    // backoffice=true (solo con claim Comercial.EmitirLigaPago): sin régimen documentado devuelve
    // todo el catálogo para Armar venta. El cliente sin constancia no ve ningún plan.
    PLANS: (rfc: string, backoffice = false) =>
      `/plans?rfc=${encodeURIComponent(rfc)}${backoffice ? "&backoffice=true" : ""}`,
    ADDITIONAL_PROCEDURES: "/additional-procedures",
    TAX_REGIMES: "/taxregimes",
    CLASSIFICATIONS: (isExpense?: boolean) =>
      `/classifications${isExpense == null ? "" : `?isExpense=${isExpense}`}`,
    // GET catalogs_procedures. Sin filtros ni paginación: las 15 filas de Catalogs.StatusDeclaration.
    DECLARATION_STATUSES: "/declaration-statuses",
  },
  FINANCES: {
    REGISTER_SALE_NEW: "/register-sale/new",
    // Backoffice: venta en nombre de un cliente registrado, firmada por el vendedor. Sin saldo
    // nace pagada; con saldo devuelve la liga de pago de 48 h. Policy Comercial.EmitirLigaPago.
    REGISTER_SALE_ON_BEHALF: (taxpayerId: number) => `/register-sale/on-behalf/${taxpayerId}`,
    // Backoffice: re-emite la liga de pago (48 h) de una venta abierta armada desde el expediente.
    REISSUE_PAYMENT_LINK_ON_BEHALF: (saleId: number) => `/register-sale/on-behalf/${saleId}/payment-link`,
    // Backoffice: activa ahora las ventas pagadas sin declaraciones de un cliente que ya tiene constancia.
    ACTIVATE_PENDING_SALES: (taxpayerId: number) => `/activate-pending/${taxpayerId}`,
    // Backoffice: cambia el plan de una venta pagada cuyo plan no cubre el régimen y la activa.
    ADJUST_SALE_PLAN: (saleId: number) => `/register-sale/on-behalf/${saleId}/ajustar-plan`,
    DISCOUNT_CODE_PREVIEW: (code: string, rfc: string) =>
      `/discount-code?code=${encodeURIComponent(code)}&rfc=${encodeURIComponent(rfc)}`,
  },
  PARTNERSHIP: {
    CORS: {
      LIST: "/cors",
      ADD: "/cors",
      DELETE: (id: number) => `/cors/${id}`,
    },
    KEYS: {
      ACTIVE: "/keys",
      GENERATE: "/keys",
      ALL: "/keys/all",
      UPLOAD: "/keys/upload",
      REVOKE: (id: number) => `/keys/${id}/revoke`,
    },
    LOGINS: "/logins",
    // Partner API v1 (Empresa.IntegracionesApiKeys)
    API_KEYS: {
      LIST: "/api-keys",
      SCOPES: "/api-keys/scopes",
      CREATE: "/api-keys",
      REVOKE: (id: number) => `/api-keys/${id}/revoke`,
    },
    API_REQUESTS: (days: number) => `/api-requests?days=${days}`,
    // Partner API v1 (Empresa.IntegracionesContribuyentes)
    TAXPAYERS: {
      LIST: (query: string) => `/taxpayers${query}`,
      UNLINK: (linkId: number) => `/taxpayers/${linkId}/unlink`,
    },
    API_STATUS: "/api-status",
    // Partner API v1 (Empresa.IntegracionesWebhooks)
    WEBHOOKS: {
      EVENT_TYPES: "/webhooks/event-types",
      LIST: "/webhooks",
      CREATE: "/webhooks",
      UPDATE: (id: number) => `/webhooks/${id}`,
      ROTATE: (id: number) => `/webhooks/${id}/rotate-secret`,
      TEST: (id: number) => `/webhooks/${id}/test`,
      DELETE: (id: number) => `/webhooks/${id}`,
      DELIVERIES: (query: string) => `/webhooks/deliveries${query}`,
      REDELIVER: (deliveryId: number) => `/webhooks/deliveries/${deliveryId}/redeliver`,
    },
  },
  /** Procedures (apiType "admin_partners"): pantalla Admin Partners (Backoffice.AdminPartners). */
  ADMIN_PARTNERS: {
    OVERVIEW: "/overview",
    ALERTS: (query: string) => `/alerts${query}`,
    ALERT_REVIEW: (id: number) => `/alerts/${id}/review`,
    ALERT_DISMISS: (id: number) => `/alerts/${id}/dismiss`,
    DETAIL: (partnershipId: number) => `/partners/${partnershipId}`,
    SUSPEND: (partnershipId: number) => `/partners/${partnershipId}/suspend`,
    BLOCK_ONBOARDING: (partnershipId: number) => `/partners/${partnershipId}/block-onboarding`,
    LIFT: (partnershipId: number, restrictionId: number) => `/partners/${partnershipId}/restrictions/${restrictionId}/lift`,
    LIMITS: (partnershipId: number) => `/partners/${partnershipId}/limits`,
  },
  /** Identity (apiType "partner_consent"): consentimiento del dueño del RFC. */
  PARTNER_CONSENT: {
    CONSENT: (token: string) => `/consent/${encodeURIComponent(token)}`,
    CONSENT_ACCEPT: (token: string) => `/consent/${encodeURIComponent(token)}/accept`,
    CONSENT_REJECT: (token: string) => `/consent/${encodeURIComponent(token)}/reject`,
    CONSENT_REPORT: (token: string) => `/consent/${encodeURIComponent(token)}/report`,
    MY_LINKS: "/my-links",
    MY_LINK_ACCEPT: (linkId: number) => `/my-links/${linkId}/accept`,
    MY_LINK_REJECT: (linkId: number) => `/my-links/${linkId}/reject`,
    MY_LINK_REVOKE: (linkId: number) => `/my-links/${linkId}/revoke`,
    MY_LINK_REPORT: (linkId: number) => `/my-links/${linkId}/report`,
  },
  PARTNERSHIP_ADMIN: {
    SCOPES_CATALOG: "/scopes",
    SCOPES: (partnershipId: number) => `/${partnershipId}/scopes`,
  },
  STRIPE: {
    PAYMENT_SHEET: "/payment-sheet",
    PROMOTION_CODE_VALIDATE: "/promotion-code/validate",
    SUBSCRIPTION_CURRENT: (rfc: string) =>
      `/subscription/current?rfc=${encodeURIComponent(rfc)}`,
    SUBSCRIPTION_CANCEL: "/subscription/cancel",
    ACTIVE_PLAN: (rfc: string) =>
      `/active-plan?rfc=${encodeURIComponent(rfc)}`,
  },
  /** Programa de referidos entre clientes (Procedures `api/referrals`). */
  REFERRALS: {
    ME: "/me",
    /** Saldo de créditos disponible (lo consulta el carrito antes de pagar). */
    BALANCE: "/balance",
    /** Saldo disponible; con `rfc` no resta lo apartado en la venta Abierta de ese RFC (la compra nueva la reemplaza). */
    BALANCE_FOR: (rfc: string) => `/balance?rfc=${encodeURIComponent(rfc)}`,
    /** Anónimo: ¿existe el código de referido? Responde solo `{ valid }`. */
    VALIDATE: (code: string) => `/validate?code=${encodeURIComponent(code)}`,
  },
  TIMBRAME: {
    PORTAL_ACCESS: "/portal-access",
  },
  MARKETING: {
    BROADCAST_PUSH: "/broadcast-push",
  },
  PUSH_TOKENS: {
    REGISTER: "/register",
  },
  GEORGE: {
    REGISTER_COMPANY: "/george/register-company",
    COMPANY: "/george/company",
    QUOTA: "/george/quota",
    UPLOAD_TICKET: "/george/upload-ticket",
    TICKETS: "/george/tickets",
    PURCHASE_TICKETS: "/george/purchase-tickets",
  },
  // apiType "download_monitor". Policy Developer.ReadDownloadMonitor. `query` ya viene armado
  // (rfc, email, from, to) con URLSearchParams; vacío = sin filtros.
  DOWNLOAD_MONITOR: {
    LIST: (query: string) => (query ? `?${query}` : ""),
    // .xlsx binario, una hoja por estatus; sin resultados el back manda 400 EXPORT_NO_RESULTS.
    EXPORT: (query: string) => `/export${query ? `?${query}` : ""}`,
    HISTORY: (id: number) => `/${id}/history`,
  },
  // apiType "special_downloads". Policy Operaciones.RunSpecialDownload. LIST arma page/pageSize y `q` (RFC) opcional.
  SPECIAL_DOWNLOADS: {
    TAXPAYER: (rfc: string) => `/taxpayer/${encodeURIComponent(rfc)}`,
    CREATE: "",
    LIST: (p: { q?: string; page: number; pageSize: number }) => {
      const qs = new URLSearchParams({ page: String(p.page), pageSize: String(p.pageSize) });
      if (p.q) qs.set("q", p.q);
      return `?${qs.toString()}`;
    },
  },
  // apiType "staging_simulator". Policy Developer.UseStagingSimulator + ambiente (404 si está apagado: Production o
  // cadenas SQL "prod"). Fabrica acuse leído, línea de captura y pago para probar sin presentar ante el SAT.
  STAGING_SIMULATOR: {
    STATUS: "/status",
    DECLARATIONS: (rfc: string, year?: number) =>
      `/taxpayers/${encodeURIComponent(rfc)}/declarations${year ? `?year=${year}` : ""}`,
    PRESENT: (id: number) => `/declarations/${id}/present`,
    PAY: (id: number) => `/declarations/${id}/pay`,
    UNPAID: (id: number) => `/declarations/${id}/unpaid`,
    REVERT: (id: number) => `/declarations/${id}/revert`,
    RELEASE: "/release",
    WATCHER_DRY_RUN: "/watcher-dry-run",
  },
  // apiType "fixed_assets" (Procedures). Activos fijos del 612: catálogo de tipos, lista del
  // contribuyente (con su origen en la declaración), alta manual, cambios (tipo, estatus, descripción)
  // y baja (venta o pérdida): POST crea o corrige la baja, DELETE la revierte (vuelve a Confirmado).
  FIXED_ASSETS: {
    TYPES: "/types",
    LIST: (rfc: string, declarationId: number) =>
      `?rfc=${encodeURIComponent(rfc)}&declarationId=${declarationId}`,
    CREATE: "",
    UPDATE: (id: number) => `/${id}`,
    DISPOSAL: (id: number) => `/${id}/disposal`,
    // Activo sin factura que ya se deprecia (R7, §11 de Requerimientos/612-calculate.md).
    CAPTURED: "/captured",
    CAPTURED_UPDATE: (id: number) => `/captured/${id}`,
  },
  // apiType "iva_favor_balances" (Procedures). Saldos a favor de IVA con su origen y sus
  // aplicaciones; POST = captura manual de meses que el sistema no tiene.
  IVA_FAVOR_BALANCES: {
    LIST: (rfc: string) => `?rfc=${encodeURIComponent(rfc)}`,
    CREATE: "",
    UPDATE: (id: number) => `/${id}`,
    /** Saldos del SAT (acuses leídos) disponibles para la declaración. */
    SAT: (declarationId: number) => `/sat/${declarationId}`,
  },
  // Cancelación comercial de declaraciones y clientes (módulo Cancelaciones, gerencia de ventas).
  // Lectura en Reports (apiType "cancellations_reports"), escritura de declaraciones en Procedures
  // (apiType "cancellations"); la baja/reactivación del contribuyente va a Identity
  // (TAXPAYER_DEACTIVATION, apiType "taxpayer_deactivation").
  CANCELLATIONS: {
    // GET cancellations_reports · q ≥ 3 caracteres (RFC / nombre / correo). Cualquiera de los 3 claims.
    TAXPAYERS_SEARCH: (q: string, skip = 0, take = 20) =>
      `/taxpayers/search?q=${encodeURIComponent(q)}&skip=${skip}&take=${take}`,
    // GET cancellations_reports · todas las filas del RFC (normales y complementarias) con
    // `cancellable` / `notCancellableReason` / `inFlight` ya resueltos por el back, más el saldo prepagado.
    TAXPAYER_DECLARATIONS: (
      taxpayerId: number,
      p: { taxRegimeId?: number; fiscalYear?: number; statusId?: number; onlyCancellable?: boolean } = {},
    ) => {
      const qs = new URLSearchParams()
      if (p.taxRegimeId) qs.set("taxRegimeId", String(p.taxRegimeId))
      if (p.fiscalYear) qs.set("fiscalYear", String(p.fiscalYear))
      if (p.statusId) qs.set("statusId", String(p.statusId))
      if (p.onlyCancellable) qs.set("onlyCancellable", "true")
      const s = qs.toString()
      return `/taxpayers/${taxpayerId}/declarations${s ? `?${s}` : ""}`
    },
    // GET cancellations · catálogo Catalogs.DeclarationCancellationReason (99 Otro exige nota). Solo sesión.
    REASONS: "/reasons",
    // POST cancellations · `{ declarationIds (1..100), reasonId, note }`. Resultado PARCIAL: 200 con
    // `cancelled` y `rejected`; 400 solo si todas se rechazan. Policy GerenciaComercial.CancelDeclaraciones.
    CANCEL_DECLARATIONS: "/declarations",
    // POST cancellations · `{ note }`. 19 → estatus previo del log (o 15). Policy GerenciaComercial.ReactivarCancelaciones.
    REACTIVATE_DECLARATION: (declarationId: number) => `/declarations/${declarationId}/reactivate`,
    // GET cancellations_reports · bitácora del RFC: TaxpayerDeactivation + DeclarationLog con Source gerencia-%.
    HISTORY: (taxpayerId: number, skip = 0, take = 100) =>
      `/history?taxpayerId=${taxpayerId}&skip=${skip}&take=${take}`,
  },
  // Canje de SAC por baja de régimen. apiType "regime_cancellations" (Procedures).
  // Lectura: ServicioCliente.ReadRegimeCancelled · opciones y canje: ServicioCliente.RedeemRegimeCancelled.
  REGIME_CANCELLATIONS: {
    // GET · maestro: una fila por contribuyente. status = pending | redeemed | all; q = RFC / correo / nombre.
    TAXPAYERS: (p: { status: string; q?: string; page: number; pageSize: number }) => {
      const qs = new URLSearchParams({ status: p.status, page: String(p.page), pageSize: String(p.pageSize) })
      if (p.q) qs.set("q", p.q)
      return `/taxpayers?${qs.toString()}`
    },
    // GET · créditos cancelados (pendientes y canjeados) de un contribuyente.
    CREDITS: (taxpayerId: number) => `?status=all&taxpayerId=${taxpayerId}&page=1&pageSize=100`,
    // GET · opciones válidas hoy para una declaración cancelada (mismas reglas del canje).
    OPTIONS: (declarationId: number) => `/${declarationId}/options`,
    // POST · canje. Una sola vez por declaración (409 REGIME_CANCELLATION_ALREADY_REDEEMED).
    REDEEM: (declarationId: number) => `/${declarationId}/redeem`,
  },
  // Modo de regularización 612 que SAC ve y cambia (apiType "regularization_modes"). Claims
  // ServicioCliente.ReadRegularizationMode / ServicioCliente.ChangeRegularizationMode.
  REGULARIZATION_MODES: {
    // GET · maestro por venta y régimen con elección del cliente. mode = Sequential | AllAtOnce; onlyChanged = solo los que SAC cambió.
    LIST: (p: { rfc?: string; mode?: string; onlyChanged?: boolean; page: number; pageSize: number }) => {
      const qs = new URLSearchParams({ page: String(p.page), pageSize: String(p.pageSize) })
      if (p.rfc) qs.set("rfc", p.rfc)
      if (p.mode) qs.set("mode", p.mode)
      if (p.onlyChanged) qs.set("onlyChanged", "true")
      return `?${qs.toString()}`
    },
    // GET · seguimiento: ventas con meses en espera cuyo cliente aún no eligió (no se ejecutan; SAC no elige por él).
    PENDING_CHOICES: (rfc?: string) => (rfc ? `/pending-choices?rfc=${encodeURIComponent(rfc)}` : "/pending-choices"),
    // GET · historial de cambios de una venta y régimen (con el modo que eligió originalmente el cliente).
    HISTORY: (saleId: number, taxRegimeId: number) => `/${saleId}/${taxRegimeId}/history`,
    // GET · vista previa del cambio (no escribe): meses que se frenan, se sueltan o no se pueden tocar.
    PREVIEW: (saleId: number, taxRegimeId: number, mode: string) => `/${saleId}/${taxRegimeId}/preview?mode=${encodeURIComponent(mode)}`,
    // POST · `{ mode, reason }`. 403 = cambio apagado en el ambiente; 409 = el cliente no ha elegido o ya está en ese modo.
    CHANGE: (saleId: number, taxRegimeId: number) => `/${saleId}/${taxRegimeId}/change`,
  },
  // Baja lógica de contribuyente (Identity, origin/dev) extendida para gerencia comercial.
  // apiType "taxpayer_deactivation". Claims Contador.DeactivateTaxpayer o GerenciaComercial.CancelCliente.
  TAXPAYER_DEACTIVATION: {
    // GET · estatus actual, declaraciones en vuelo, saldo prepagado, suscripción encontrada.
    PREVIEW: (taxpayerId: number) => `/${taxpayerId}/deactivation-preview`,
    // POST · `{ hard:false, confirmRfc, reasonId, reasonNote, requestReference, password,
    //   cancelOpenDeclarations, cancelSubscription }`. Borra CIEC, e.firma y cuentas bancarias.
    DEACTIVATE: (taxpayerId: number) => `/${taxpayerId}/deactivate`,
    // POST · `{ note, reactivateDeclarations }`. Policy GerenciaComercial.ReactivarCancelaciones.
    REACTIVATE: (taxpayerId: number) => `/${taxpayerId}/reactivate`,
  },
  USER_NOTIFICATIONS: {
    ROOT: "",
    UNREAD_COUNT: "/unread-count",
    READ: (id: string) => `/${id}/read`,
    MARK_ALL_READ: "/mark-all-read",
    DELETE: (id: string) => `/${id}`,
    SEED_TEST: "/seed-test",
  },
} as const;
