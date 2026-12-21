export interface PartnersError {
  statusCode: number;
  message: string;
}

export interface Partner {
  id: number;
  name: string;
  code: string;
  receivesCommission: boolean;
  isAlliance: boolean;
  b2B2CExecutiveUserId: string | null;
  b2B2CExecutiveName: string | null;
  allianceStartDate: string | null;
  discountCodesCount: number;
  isActive: boolean;
  createdAt: string;
}

export interface SavePartnerInput {
  id?: number;
  name: string;
  receivesCommission: boolean;
  b2b2cExecutiveUserId?: string;
  allianceStartDate?: string;
  isActive: boolean;
}

// ── Perfil Empresa (spec-perfil-empresa §3.1/§5.1) ─────────────────────────────

export interface CompanyPrice {
  id: number;
  subscriptionPlanId: number;
  planName: string;
  listPrice: number;
  priceMxn: number;
  validFrom: string;
  validTo: string | null;
}

export interface CompanyAdmin {
  userId: string;
  fullName: string | null;
  email: string;
  isActive: boolean;
  createdAt: string | null;
}

export interface CompanyPlanOption {
  id: number;
  name: string;
  listPrice: number;
  billingPeriod: string;
}

/** 1 Stripe · 2 Transferencia. */
export type CompanyBillingMode = 1 | 2;

/** 1 Contabilízate · 2 Empleados (declaración anual 605 vía Godín) · 3 Ambos. Decide el menú de Mi empresa. */
export type CompanyProduct = 1 | 2 | 3;

export const COMPANY_PRODUCT_LABEL: Record<CompanyProduct, string> = {
  1: 'Contabilízate',
  2: 'Empleados',
  3: 'Ambos',
};

/** Modalidad de venta a empleados (producto Empleados; spec-godin-empresarial-modalidades-de-venta §5). */
export type CompanyEmployeeSalesMode = 1 | 2 | 3;

export const COMPANY_SALES_MODE_LABEL: Record<CompanyEmployeeSalesMode, string> = {
  1: 'Empresa paga (cupo anual)',
  2: 'Cupón: el empleado paga con descuento',
  3: 'Mixta: cupo mientras haya, después cupón',
};

/** Respuesta de POST empresas/{id}/plan-anual: el cobro único del cupo, si se emitió. */
export interface SaveCompanyAnnualPlanResult {
  billingNote: string | null;
  statement: { id: number; period: string; total: number; status: number; stripeInvoiceId: string | null } | null;
}

/** Cupo de declaraciones anuales contratadas por ejercicio (producto Empleados). */
export interface CompanyAnnualPlan {
  id: number;
  fiscalYear: number;
  declarationsContracted: number;
  /** Asignaciones vigentes = cupo usado. */
  assigned: number;
  available: number;
  unitPriceMxn: number | null;
  contractedAt: string;
  expiresAt: string | null;
}

export interface SaveCompanyAnnualPlanInput {
  partnershipId: number;
  fiscalYear: number;
  declarationsContracted: number;
  unitPriceMxn: number | null;
  expiresAt: string | null;
}

export interface CompanyProfile {
  partnershipId: number;
  partnershipName: string;
  partnershipCode: string;
  partnershipIsActive: boolean;
  isAlliance: boolean;
  b2B2CExecutiveName: string | null;
  /** false = la alianza aún no opera como empresa. */
  hasProfile: boolean;
  rfc: string | null;
  legalName: string | null;
  billingEmail: string | null;
  stripeCustomerId: string | null;
  billingMode: CompanyBillingMode;
  maxActivationsPerMonth: number | null;
  monthlyBudgetMxn: number | null;
  autoApproveBatches: boolean;
  blockOnOverdueDays: number;
  accountExecutiveUserId: string | null;
  accountExecutiveName: string | null;
  hasSso: boolean;
  isActive: boolean;
  product: CompanyProduct;
  /** 1 Empresa paga · 2 Cupón · 3 Mixta. Solo aplica con producto Empleados o Ambos. */
  employeeSalesMode: CompanyEmployeeSalesMode;
  /** Descuento sobre lista (0–100) para planes sin precio pactado; null = sin descuento. */
  discountPercent: number | null;
  linkedUsersCount: number;
  prices: CompanyPrice[];
  /** Planes a los que no se aplica el porcentaje: cobran lista salvo precio fijo. */
  excludedPlanIds: number[];
  admins: CompanyAdmin[];
  planOptions: CompanyPlanOption[];
  annualPlans: CompanyAnnualPlan[];
}

export interface SaveCompanyProfileInput {
  partnershipId: number;
  rfc: string;
  legalName: string;
  billingEmail: string;
  stripeCustomerId: string | null;
  billingMode: CompanyBillingMode;
  maxActivationsPerMonth: number | null;
  monthlyBudgetMxn: number | null;
  autoApproveBatches: boolean;
  blockOnOverdueDays: number;
  accountExecutiveUserId: string | null;
  hasSso: boolean;
  isActive: boolean;
  product: CompanyProduct;
  /** 1 Empresa paga · 2 Cupón · 3 Mixta. Solo aplica con producto Empleados o Ambos. */
  employeeSalesMode: CompanyEmployeeSalesMode;
}

export interface CompanyPriceInput {
  subscriptionPlanId: number;
  priceMxn: number;
  validFrom: string;
  validTo: string | null;
}

/** Alta del administrador delegado (POST users/create-user de Identity con el rol AdminPartnership). */
export interface CreateCompanyAdminInput {
  partnershipId: number;
  email: string;
  fullName: string;
  phone?: string;
  roleId: string;
}

export interface SavePartnerResponse {
  success: boolean;
  partnerId: number;
  /** Los 3 códigos de descuento generados automáticamente (solo al crear). */
  generatedCodes: string[] | null;
}

/* ---------- Código de alta de aliados (Identity: api/partnership-signup-codes) ---------- */

/** Estatus calculado por el backend (no se guarda). */
export type PartnershipSignupCodeStatus = "vigente" | "canjeado" | "vencido" | "revocado";

export interface PartnershipSignupCode {
  id: number;
  /** Últimos 4 del código: el código completo solo se ve al generarlo. */
  codeLast4: string;
  status: PartnershipSignupCodeStatus;
  createdAt: string;
  createdByEmail: string | null;
  expiresAt: string;
  redeemedAt: string | null;
  redeemedByEmail: string | null;
}

/** Respuesta de generar: `code` viene en claro UNA sola vez. */
export interface GeneratedPartnershipSignupCode {
  id: number;
  code: string;
  expiresAt: string;
}
