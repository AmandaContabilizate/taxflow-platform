"use server";

import { ApiError, fetchPost, fetchPut } from "@/lib/api";
import { API_ROUTES } from "@/lib/api/apiRoutes";
import { type Result, err, ok } from "@/lib/common";
import type { CompanyPriceInput, PartnersError, SaveCompanyAnnualPlanInput, SaveCompanyAnnualPlanResult, SaveCompanyProfileInput } from "../types";

function detailOf(e: ApiError): string {
  return typeof e.body === "object" && e.body !== null && "detail" in e.body
    ? String((e.body as { detail?: string }).detail)
    : e.message;
}

/** Crea o actualiza el perfil de empresa de la alianza (PUT empresas/{id}/perfil). */
export async function saveCompanyProfile(input: SaveCompanyProfileInput): Promise<Result<true, PartnersError>> {
  try {
    const { partnershipId, ...body } = input;
    await fetchPut<unknown>(API_ROUTES.EMPRESAS.PERFIL(partnershipId), body, "empresas");
    return ok(true);
  } catch (e) {
    if (e instanceof ApiError) return err({ statusCode: e.status, message: detailOf(e) });
    console.error("[saveCompanyProfile] Error:", e);
    return err({ statusCode: 500, message: "No pudimos guardar el perfil de la empresa." });
  }
}

/** Producto Empleados: contrata o amplía el cupo anual de un ejercicio (POST empresas/{id}/plan-anual). */
export async function saveCompanyAnnualPlan(input: SaveCompanyAnnualPlanInput): Promise<Result<SaveCompanyAnnualPlanResult, PartnersError>> {
  try {
    const { partnershipId, ...body } = input;
    const res = await fetchPost<{ billingNote?: string | null; statement?: SaveCompanyAnnualPlanResult["statement"] }>(API_ROUTES.EMPRESAS.PLAN_ANUAL(partnershipId), body, "empresas");
    return ok({ billingNote: res?.billingNote ?? null, statement: res?.statement ?? null });
  } catch (e) {
    if (e instanceof ApiError) return err({ statusCode: e.status, message: detailOf(e) });
    console.error("[saveCompanyAnnualPlan] Error:", e);
    return err({ statusCode: 500, message: "No pudimos guardar el plan anual." });
  }
}

/** Reemplaza la lista de precios pactados (PUT empresas/{id}/precios). */
export async function saveCompanyPrices(
  partnershipId: number,
  prices: CompanyPriceInput[],
  discountPercent: number | null = null,
  excludedPlanIds: number[] = [],
): Promise<Result<true, PartnersError>> {
  try {
    await fetchPut<unknown>(API_ROUTES.EMPRESAS.PRECIOS(partnershipId), { prices, discountPercent, excludedPlanIds }, "empresas");
    return ok(true);
  } catch (e) {
    if (e instanceof ApiError) return err({ statusCode: e.status, message: detailOf(e) });
    console.error("[saveCompanyPrices] Error:", e);
    return err({ statusCode: 500, message: "No pudimos guardar los precios." });
  }
}
