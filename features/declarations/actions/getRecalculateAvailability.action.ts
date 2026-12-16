'use server'

import { ApiError, fetchGet } from '@/lib/api'
import { API_ROUTES } from '@/lib/api/apiRoutes'
import { type Result, err, ok } from '@/lib/common'
import type { DeclarationsError, RecalculateAvailability } from '../types'

/**
 * ¿El contador puede correr ahora el Recalcular completo de esta declaración?
 * Solo lectura: el POST revalida igual.
 */
export async function getRecalculateAvailability(
  declarationId: number,
): Promise<Result<RecalculateAvailability, DeclarationsError>> {
  if (!declarationId || declarationId <= 0) {
    return err({ statusCode: 400, message: 'Declaración inválida.', code: 'INVALID_REQUEST' })
  }

  try {
    const data = await fetchGet<RecalculateAvailability>(
      API_ROUTES.DECLARATION.RECALCULATE_CAN_RUN(declarationId),
      'declaration',
    )
    return ok(data)
  } catch (e) {
    if (e instanceof ApiError) {
      return err({ statusCode: e.status, message: e.message, code: e.errorCode })
    }
    console.error('[getRecalculateAvailability] Error:', e)
    return err({ statusCode: 500, message: 'No pudimos consultar el límite de recálculo.' })
  }
}
