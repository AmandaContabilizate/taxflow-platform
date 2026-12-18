"use server";

import { ApiError, fetchGet } from "@/lib/api";
import { API_ROUTES } from "@/lib/api/apiRoutes";
import { problemDetailMessage } from "@/lib/api/problemDetail";
import { type Result, err, ok } from "@/lib/common";
import type {
  AnnualDeclarationsError,
  AnnualDeclarationsQuery,
  PagedAnnualDeclarations,
} from "../types";

export async function getAnnualDeclarations(
  query: AnnualDeclarationsQuery = {},
): Promise<Result<PagedAnnualDeclarations, AnnualDeclarationsError>> {
  try {
    const data = await fetchGet<PagedAnnualDeclarations>(
      API_ROUTES.ANNUAL_DECLARATIONS.LIST(query),
      "annual_declarations",
    );
    return ok({
      items: Array.isArray(data?.items) ? data.items : [],
      total: data?.total ?? 0,
      skip: data?.skip ?? query.skip ?? 0,
      take: data?.take ?? query.take ?? 50,
    });
  } catch (e) {
    if (e instanceof ApiError) {
      return err({ statusCode: e.status, message: problemDetailMessage(e) });
    }
    console.error("[getAnnualDeclarations] Error:", e);
    return err({
      statusCode: 500,
      message: "No pudimos obtener las declaraciones anuales.",
    });
  }
}
