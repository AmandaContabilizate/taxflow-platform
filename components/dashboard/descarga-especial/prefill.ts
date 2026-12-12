import { normalizeRfc } from '@/features/specialDownloads/schemas/createSpecialDownload.schema'
import type { UrlPatch } from '../url-state'
import { todayMx } from './dates'

export const SPECIAL_DOWNLOAD_SCREEN = 'descarga-especial'

const RFC_KEY = 'drfc'
const START_KEY = 'dstart'
const END_KEY = 'dend'
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/

/** Parámetros con los que otra pantalla precarga el formulario; el formulario los lee y los borra al montar. */
export const CLEAR_PREFILL_PATCH: UrlPatch = { [RFC_KEY]: null, [START_KEY]: null, [END_KEY]: null }

// Mismo reseteo que `go()` en dashboard/index.tsx al cambiar de pantalla, más el buscador del historial de esta.
const LEAVING_SCREEN_RESET: UrlPatch = {
  rfc: null,
  regimen: null,
  decl: null,
  year: null,
  period: null,
  status: null,
  skip: null,
  pmode: null,
  pyear: null,
  pmonth: null,
  estatus: null,
  tip: null,
  dq: null,
  dpage: null,
}

export interface SpecialDownloadPrefill {
  rfc: string
  startDate: string
  endDate: string
}

/**
 * Del primer al último día del mes de una declaración mensual (periodValueId 101–112), con el fin recortado
 * a hoy: el backend rechaza fines futuros. Sin rango (null) si el periodo no es mensual o el mes aún no empieza.
 * Todo son strings `yyyy-MM-dd`; con `Date` se correría un día por huso.
 */
export function monthRange(
  fiscalYear: number | null | undefined,
  periodValueId: number | null | undefined,
  today: string,
): { start: string; end: string } | null {
  if (!fiscalYear || !periodValueId || periodValueId < 101 || periodValueId > 112) return null
  const month = periodValueId - 100
  const mm = String(month).padStart(2, '0')
  const start = `${fiscalYear}-${mm}-01`
  if (start > today) return null
  const lastDay = new Date(Date.UTC(fiscalYear, month, 0)).getUTCDate()
  const end = `${fiscalYear}-${mm}-${String(lastDay).padStart(2, '0')}`
  return { start, end: end > today ? today : end }
}

/** Cambio de URL que abre Descarga especial con el RFC y el mes de la declaración ya capturados. */
export function specialDownloadPrefillPatch(
  input: { rfc: string; fiscalYear: number | null | undefined; periodValueId: number | null | undefined },
  today: string = todayMx(),
): UrlPatch {
  const range = monthRange(input.fiscalYear, input.periodValueId, today)
  return {
    ...LEAVING_SCREEN_RESET,
    s: SPECIAL_DOWNLOAD_SCREEN,
    [RFC_KEY]: normalizeRfc(input.rfc),
    [START_KEY]: range?.start ?? null,
    [END_KEY]: range?.end ?? null,
  }
}

export function readSpecialDownloadPrefill(params: URLSearchParams): SpecialDownloadPrefill {
  const start = params.get(START_KEY) ?? ''
  const end = params.get(END_KEY) ?? ''
  return {
    rfc: normalizeRfc(params.get(RFC_KEY) ?? ''),
    startDate: ISO_DATE.test(start) ? start : '',
    endDate: ISO_DATE.test(end) ? end : '',
  }
}
