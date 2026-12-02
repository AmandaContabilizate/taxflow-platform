"use server";

import { ApiError, fetchGet } from "@/lib/api";
import { API_ROUTES } from "@/lib/api/apiRoutes";
import { type Result, err, ok } from "@/lib/common";
import type { InvoiceComplementDetail } from "../types";

interface InvoiceComplementError {
  statusCode: number;
  message: string;
  /** INVOICE_COMPLEMENT_NOT_FOUND | DECLARATION_NOT_FOUND | INVALID_REQUEST. */
  code?: string;
}

/**
 * Detalle deserializado de un complemento de un comprobante de la declaración (estado de cuenta de
 * combustible ecc11/ecc12, nómina). Misma policy que la lista de comprobantes
 * (Contador.ReadDeclaraciones, o Contador.ConsultaDeclaraciones con `consulta`).
 */
export async function getInvoiceComplement(params: {
  declarationId: number;
  invoiceId: number;
  /** `code` de `InvoiceComplement` en la lista de comprobantes. */
  typeCode: string;
  consulta?: boolean;
}): Promise<Result<InvoiceComplementDetail, InvoiceComplementError>> {
  const { declarationId, invoiceId, typeCode, consulta } = params;
  if (!declarationId || declarationId <= 0 || !invoiceId || invoiceId <= 0 || !typeCode) {
    return err({ statusCode: 400, message: "Complemento inválido.", code: "INVALID_REQUEST" });
  }

  try {
    const data = await fetchGet<InvoiceComplementDetail>(
      API_ROUTES.DECLARATIONS_OPS.INVOICE_COMPLEMENT({ declarationId, invoiceId, typeCode, consulta }),
      "declarations_reports",
    );
    if (!data) {
      return err({ statusCode: 500, message: "No pudimos obtener el detalle del complemento." });
    }
    return ok(data);
  } catch (e) {
    if (e instanceof ApiError) {
      return err({ statusCode: e.status, message: e.message, code: e.errorCode });
    }
    console.error("[getInvoiceComplement] Error:", e);
    return err({ statusCode: 500, message: "No pudimos obtener el detalle del complemento." });
  }
}
