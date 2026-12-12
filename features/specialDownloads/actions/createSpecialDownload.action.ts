"use server";

import { ApiError, fetchPost } from "@/lib/api";
import { API_ROUTES } from "@/lib/api/apiRoutes";
import { type Result, err, ok } from "@/lib/common";
import { type CreateSpecialDownloadInput, createSpecialDownloadSchema } from "../schemas/createSpecialDownload.schema";
import type { CreateSpecialDownloadResult, SpecialDownloadsError } from "../types";

export async function createSpecialDownload(
  input: CreateSpecialDownloadInput,
): Promise<Result<CreateSpecialDownloadResult, SpecialDownloadsError>> {
  const parsed = createSpecialDownloadSchema.safeParse(input);
  if (!parsed.success) {
    return err({
      statusCode: 400,
      message: parsed.error.issues[0]?.message ?? "Parámetros inválidos.",
      code: "INVALID_INPUT",
    });
  }

  try {
    const data = await fetchPost<CreateSpecialDownloadResult>(
      API_ROUTES.SPECIAL_DOWNLOADS.CREATE,
      parsed.data,
      "special_downloads",
    );
    return ok(data);
  } catch (e) {
    if (e instanceof ApiError) {
      return err({ statusCode: e.status, message: e.message, code: e.errorCode });
    }
    console.error("[createSpecialDownload] Error:", e);
    return err({ statusCode: 500, message: "No pudimos registrar la descarga especial." });
  }
}
