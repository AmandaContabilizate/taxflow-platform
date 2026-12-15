"use server";

import { ApiError, fetchGet } from "@/lib/api";
import { API_ROUTES } from "@/lib/api/apiRoutes";
import { type Result, err, ok } from "@/lib/common";
import type { PendingRegularizationChoice } from "../types";

interface PendingChoicesError {
  statusCode: number;
  message: string;
}

/**
 * Elecciones de modo (esperar / de golpe) que el usuario aún no hace: regularizaciones 612 compradas que
 * nacieron "En espera". Lista vacía = nada que preguntar.
 */
export async function getPendingRegularizationChoices(): Promise<
  Result<PendingRegularizationChoice[], PendingChoicesError>
> {
  try {
    const data = await fetchGet<PendingRegularizationChoice[]>(
      API_ROUTES.SALES.REGULARIZATION_CHOICE_PENDING,
      "sales_procedures",
    );
    return ok(data ?? []);
  } catch (e) {
    if (e instanceof ApiError) {
      return err({ statusCode: e.status, message: e.message });
    }
    console.error("[getPendingRegularizationChoices] Error:", e);
    return err({ statusCode: 500, message: "No pudimos consultar tus elecciones pendientes." });
  }
}
