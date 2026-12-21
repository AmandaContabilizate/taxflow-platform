"use server";

import { ApiError, fetchGet } from "@/lib/api";
import { API_ROUTES } from "@/lib/api/apiRoutes";
import { type Result, err, ok } from "@/lib/common";
import type {
  RegimeCancellationStatusFilter,
  RegimeCancellationTaxpayersPage,
  RegimeCancellationsError,
} from "../types";

/** Maestro de SAC: contribuyentes con canjes posibles, paginado; `q` filtra por RFC, correo o nombre. */
export async function getRegimeCancellationTaxpayers(params: {
  status: RegimeCancellationStatusFilter;
  q: string;
  page: number;
  pageSize: number;
}): Promise<Result<RegimeCancellationTaxpayersPage, RegimeCancellationsError>> {
  try {
    const data = await fetchGet<RegimeCancellationTaxpayersPage>(
      API_ROUTES.REGIME_CANCELLATIONS.TAXPAYERS({
        status: params.status,
        q: params.q.trim() || undefined,
        page: params.page,
        pageSize: params.pageSize,
      }),
      "regime_cancellations",
    );
    return ok(data);
  } catch (e) {
    if (e instanceof ApiError) {
      return err({ statusCode: e.status, message: e.message, code: e.errorCode });
    }
    console.error("[getRegimeCancellationTaxpayers] Error:", e);
    return err({ statusCode: 500, message: "No pudimos cargar los contribuyentes con canjes." });
  }
}
