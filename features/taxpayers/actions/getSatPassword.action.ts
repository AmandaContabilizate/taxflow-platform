"use server";

import { ApiError, fetchGet, fetchPost } from "@/lib/api";
import { API_ROUTES } from "@/lib/api/apiRoutes";
import { type Result, err, ok } from "@/lib/common";
import { credentialCheckSchema, satPasswordSchema } from "../schemas/satPassword.schema";
import type { CredentialCheck, CredentialCheckOptions, SatPassword } from "../types";

interface SatPasswordError {
  statusCode: number;
  message: string;
  errorCode?: string;
  /** Presente cuando falta confirmar la identidad: con qué puede hacerlo esta persona. */
  check?: CredentialCheckOptions;
}

interface SatPasswordResponse {
  satPassword?: string | null;
  publicId?: string | null;
  rfc?: string | null;
  ciecState?: number | null;
  digitalIdentities?: { identityCertPath: string }[] | null;
}

/**
 * CIEC del contribuyente (Identity, apiType `taxpayers`, policy
 * `Contador.GetSatPassword`). Se pide SIEMPRE bajo demanda: la respuesta trae la
 * contraseña en claro, así que no se cachea, no se loguea y quien la consuma la
 * borra del estado en cuanto la oculta.
 *
 * Al personal el backend le pide confirmar su identidad (403 `STEP_UP_REQUIRED`).
 * Con `check` se comprueba y se lee en la misma llamada: el permiso que entrega el
 * backend se usa aquí mismo y nunca llega al navegador.
 */
export async function getSatPassword(
  rfc: string,
  check?: CredentialCheck,
): Promise<Result<SatPassword, SatPasswordError>> {
  const parsed = satPasswordSchema.safeParse({ rfc });
  if (!parsed.success) {
    return err({ statusCode: 400, message: "RFC inválido." });
  }

  const parsedCheck = check ? credentialCheckSchema.safeParse(check) : null;
  if (parsedCheck && !parsedCheck.success) {
    return err({ statusCode: 400, message: "Escribe tu contraseña o el código.", errorCode: "STEP_UP_INVALID" });
  }

  try {
    let headers: Record<string, string> | undefined;
    if (parsedCheck) {
      const { grant } = await fetchPost<{ grant: string }>(
        API_ROUTES.TAXPAYERS.CREDENTIAL_VERIFY,
        { rfc: parsed.data.rfc, ...parsedCheck.data },
        "taxpayers",
      );
      headers = { "X-Credential-Grant": grant };
    }
    const data = await fetchGet<SatPasswordResponse>(
      API_ROUTES.TAXPAYERS.SAT_PASSWORD(parsed.data.rfc),
      "taxpayers",
      { headers, cache: "no-store" },
    );
    return ok({
      satPassword: data?.satPassword ?? "",
      publicId: data?.publicId ?? "",
      rfc: data?.rfc ?? parsed.data.rfc,
      tieneEfirma: (data?.digitalIdentities?.length ?? 0) > 0,
      ciecState: data?.ciecState ?? undefined,
    });
  } catch (e) {
    if (e instanceof ApiError) {
      const body = e.body as Partial<CredentialCheckOptions> | null;
      return err({
        statusCode: e.status,
        message: e.message,
        errorCode: e.errorCode,
        check:
          e.errorCode === "STEP_UP_REQUIRED"
            ? { methods: body?.methods ?? [], emailHint: body?.emailHint ?? null }
            : undefined,
      });
    }
    console.error("[getSatPassword] Error al consultar credenciales SAT.");
    return err({
      statusCode: 500,
      message: "No pudimos obtener las credenciales SAT.",
    });
  }
}
