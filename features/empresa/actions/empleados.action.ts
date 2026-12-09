"use server";

import { ApiError, fetchGet, fetchPost, fetchPut } from "@/lib/api";
import { API_ROUTES } from "@/lib/api/apiRoutes";
import { type Result, err, ok } from "@/lib/common";
import type {
  CompanyConfiguration,
  CompanyDeductionsSummary,
  CompanyPersonDeductions,
  EmpresaError,
  SendRemindersResult,
} from "../types";

// Producto Empleados (spec-vista-empresarial-empleados §5.2): gastos deducibles agrupados, gastos por persona,
// recordatorios de la anual y configuración (contacto, plantilla de invitación, recordatorios automáticos).

function toError(e: unknown, fallback: string, tag: string): EmpresaError {
  if (e instanceof ApiError) {
    const body = e.body as { errorCode?: string; message?: string } | null;
    return { statusCode: e.status, errorCode: e.errorCode ?? body?.errorCode, message: body?.message ?? e.message };
  }
  console.error(`[${tag}] Error:`, e);
  return { statusCode: 500, message: fallback };
}

function withCompany(qs: URLSearchParams, partnershipId?: number): string {
  if (partnershipId) qs.set("partnershipId", String(partnershipId));
  const s = qs.toString();
  return s ? `?${s}` : "";
}

/** Gastos deducibles agrupados por categoría (Empresa.VerGastosDeducibles + producto Empleados). */
export async function getCompanyDeductions(
  params: { fiscalYear?: number; area?: string; branch?: string; partnershipId?: number } = {},
): Promise<Result<CompanyDeductionsSummary, EmpresaError>> {
  try {
    const qs = new URLSearchParams();
    if (params.fiscalYear) qs.set("fiscalYear", String(params.fiscalYear));
    if (params.area) qs.set("area", params.area);
    if (params.branch) qs.set("branch", params.branch);
    const data = await fetchGet<{ success: boolean; gastos: CompanyDeductionsSummary }>(
      `${API_ROUTES.EMPRESA.GASTOS}${withCompany(qs, params.partnershipId)}`,
      "empresa",
    );
    return ok(data.gastos);
  } catch (e) {
    return err(toError(e, "No pudimos cargar los gastos deducibles.", "getCompanyDeductions"));
  }
}

/** Gastos por categoría de una persona (solo si autorizó el alcance). */
export async function getCompanyPersonDeductions(
  personId: number,
  params: { fiscalYear?: number; partnershipId?: number } = {},
): Promise<Result<CompanyPersonDeductions, EmpresaError>> {
  try {
    const qs = new URLSearchParams();
    if (params.fiscalYear) qs.set("fiscalYear", String(params.fiscalYear));
    const data = await fetchGet<{ success: boolean; gastos: CompanyPersonDeductions }>(
      `${API_ROUTES.EMPRESA.PERSONA_GASTOS(personId)}${withCompany(qs, params.partnershipId)}`,
      "empresa",
    );
    return ok(data.gastos);
  } catch (e) {
    return err(toError(e, "No pudimos cargar los gastos de la persona.", "getCompanyPersonDeductions"));
  }
}

/** Recordatorio de la anual: ids concretos, o todos los registrados sin presentar (opcionalmente un solo estatus). */
export async function sendCompanyReminders(
  input: { ids?: number[]; estatus?: number; ejercicio?: number },
  partnershipId?: number,
): Promise<Result<SendRemindersResult, EmpresaError>> {
  try {
    const qs = new URLSearchParams();
    const data = await fetchPost<{ success: boolean; resultado: SendRemindersResult }>(
      `${API_ROUTES.EMPRESA.RECORDATORIO}${withCompany(qs, partnershipId)}`,
      input,
      "empresa",
    );
    return ok(data.resultado);
  } catch (e) {
    return err(toError(e, "No pudimos enviar los recordatorios.", "sendCompanyReminders"));
  }
}

export async function getCompanyConfiguration(partnershipId?: number): Promise<Result<CompanyConfiguration, EmpresaError>> {
  try {
    const qs = new URLSearchParams();
    const data = await fetchGet<{ success: boolean; configuracion: CompanyConfiguration }>(
      `${API_ROUTES.EMPRESA.CONFIGURACION}${withCompany(qs, partnershipId)}`,
      "empresa",
    );
    return ok(data.configuracion);
  } catch (e) {
    return err(toError(e, "No pudimos cargar la configuración.", "getCompanyConfiguration"));
  }
}

export async function saveCompanyConfiguration(
  input: Omit<CompanyConfiguration, "defaultInviteSubject" | "defaultInviteMessage">,
  partnershipId?: number,
): Promise<Result<true, EmpresaError>> {
  try {
    const qs = new URLSearchParams();
    await fetchPut<unknown>(`${API_ROUTES.EMPRESA.CONFIGURACION}${withCompany(qs, partnershipId)}`, input, "empresa");
    return ok(true);
  } catch (e) {
    return err(toError(e, "No pudimos guardar la configuración.", "saveCompanyConfiguration"));
  }
}
