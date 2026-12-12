"use server";

import { ApiError, fetchGet } from "@/lib/api";
import { API_ROUTES } from "@/lib/api/apiRoutes";
import { type Result, err, ok } from "@/lib/common";
import { specialDownloadRfcSchema } from "../schemas/createSpecialDownload.schema";
import type { SpecialDownloadTaxpayer, SpecialDownloadsError } from "../types";

export async function getSpecialDownloadTaxpayer(
  rfc: string,
): Promise<Result<SpecialDownloadTaxpayer, SpecialDownloadsError>> {
  const parsed = specialDownloadRfcSchema.safeParse(rfc);
  if (!parsed.success) {
    return err({
      statusCode: 400,
      message: parsed.error.issues[0]?.message ?? "RFC inválido.",
      code: "INVALID_RFC_FORMAT",
    });
  }

  try {
    const data = await fetchGet<SpecialDownloadTaxpayer>(
      API_ROUTES.SPECIAL_DOWNLOADS.TAXPAYER(parsed.data),
      "special_downloads",
    );
    return ok(data);
  } catch (e) {
    if (e instanceof ApiError) {
      return err({ statusCode: e.status, message: e.message, code: e.errorCode });
    }
    console.error("[getSpecialDownloadTaxpayer] Error:", e);
    return err({ statusCode: 500, message: "No pudimos validar el RFC." });
  }
}
