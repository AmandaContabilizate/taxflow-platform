"use server"

import { ApiError, fetchPostMultipart } from "@/lib/api"
import { API_ROUTES } from "@/lib/api/apiRoutes"
import { type Result, err, ok } from "@/lib/common"

export interface RegisterPaymentReceiptResponse {
  declarationId: number
  paymentStatus: number
  receiptUrl: string
  registeredAt: string
}

export interface RegisterPaymentReceiptError {
  statusCode: number
  message: string
}

/**
 * Sube el comprobante de pago (PDF) de una declaración ya presentada y la marca como pagada. No cambia su estatus.
 * Es la evidencia que pide el modo secuencial 612 en periodos ≤2024, donde el SAT no deja consultar el pago.
 */
export async function registerPaymentReceiptAction(
  declarationId: number,
  formData: FormData,
): Promise<Result<RegisterPaymentReceiptResponse, RegisterPaymentReceiptError>> {
  try {
    const data = await fetchPostMultipart<RegisterPaymentReceiptResponse>(
      API_ROUTES.DECLARATION.PAYMENT_RECEIPT(declarationId),
      formData,
      "declaration",
    )
    return ok(data)
  } catch (e) {
    if (e instanceof ApiError) {
      return err({ statusCode: e.status, message: e.message })
    }
    console.error("[registerPaymentReceiptAction] Error:", e)
    return err({
      statusCode: 500,
      message: "No se pudo registrar el comprobante de pago. Intenta nuevamente.",
    })
  }
}
