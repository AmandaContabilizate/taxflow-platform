"use server";

import { ApiError, fetchGet } from "@/lib/api";
import { API_ROUTES } from "@/lib/api/apiRoutes";
import { type Result, err, ok } from "@/lib/common";
import type { SpecialDownloadsError, SpecialDownloadsPage } from "../types";

export async function getSpecialDownloads(params: {
  q: string;
  page: number;
  pageSize: number;
}): Promise<Result<SpecialDownloadsPage, SpecialDownloadsError>> {
  try {
    const data = await fetchGet<SpecialDownloadsPage>(
      API_ROUTES.SPECIAL_DOWNLOADS.LIST({
        q: params.q.trim() || undefined,
        page: params.page,
        pageSize: params.pageSize,
      }),
      "special_downloads",
    );
    return ok(data);
  } catch (e) {
    if (e instanceof ApiError) {
      return err({ statusCode: e.status, message: e.message, code: e.errorCode });
    }
    console.error("[getSpecialDownloads] Error:", e);
    return err({ statusCode: 500, message: "No pudimos cargar el historial de descargas especiales." });
  }
}
