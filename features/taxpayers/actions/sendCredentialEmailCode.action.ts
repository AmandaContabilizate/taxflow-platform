"use server";

import { ApiError, fetchPost } from "@/lib/api";
import { API_ROUTES } from "@/lib/api/apiRoutes";
import { type Result, err, ok } from "@/lib/common";
import { satPasswordSchema } from "../schemas/satPassword.schema";

/** Manda al correo de quien tiene la sesión un código que solo sirve para leer credenciales de este RFC. */
export async function sendCredentialEmailCode(
  rfc: string,
): Promise<Result<true, { statusCode: number; message: string }>> {
  const parsed = satPasswordSchema.safeParse({ rfc });
  if (!parsed.success) return err({ statusCode: 400, message: "RFC inválido." });

  try {
    await fetchPost(API_ROUTES.TAXPAYERS.CREDENTIAL_EMAIL_CODE, { rfc: parsed.data.rfc }, "taxpayers");
    return ok(true as const);
  } catch (e) {
    if (e instanceof ApiError) return err({ statusCode: e.status, message: e.message });
    console.error("[sendCredentialEmailCode] Error al pedir el código.");
    return err({ statusCode: 500, message: "No pudimos enviar el código. Intenta de nuevo." });
  }
}
