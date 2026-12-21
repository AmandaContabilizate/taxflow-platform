'use server'

import { ApiError, fetchGet, fetchPatch, fetchPost, fetchPut } from '@/lib/api'
import { API_ROUTES } from '@/lib/api/apiRoutes'
import { type Result, err, ok } from '@/lib/common'
import type {
  SaveTipCatalogInput,
  TaxpayerTip,
  TipCatalogItem,
  TipCatalogOptions,
  TipEvaluationResult,
  TipsError,
} from '../types'

// Tips fiscales (spec-tips-fiscales §6): cliente (api/tips), expediente (api/taxpayers/{id}/tips) y catálogo.

function toError(e: unknown, fallback: string, tag: string): TipsError {
  if (e instanceof ApiError) {
    const body = e.body as { errorCode?: string; error?: string; message?: string } | null
    return {
      statusCode: e.status,
      errorCode: e.errorCode ?? body?.errorCode,
      message: body?.error ?? body?.message ?? e.message,
    }
  }
  console.error(`[${tag}] Error:`, e)
  return { statusCode: 500, message: fallback }
}

function rfcQuery(rfc?: string | null, extra?: Record<string, string>): string {
  const qs = new URLSearchParams()
  if (rfc) qs.set('rfc', rfc)
  for (const [k, v] of Object.entries(extra ?? {})) qs.set(k, v)
  const s = qs.toString()
  return s ? `?${s}` : ''
}

// ───────────────────────── Cliente ─────────────────────────

/** Tips vigentes del contribuyente (del token; `rfc` cuando el usuario tiene varios). */
export async function getMyTips(rfc?: string | null, todos = false): Promise<Result<TaxpayerTip[], TipsError>> {
  try {
    const data = await fetchGet<TaxpayerTip[]>(
      `${API_ROUTES.TIPS.LIST}${rfcQuery(rfc, todos ? { todos: 'true' } : undefined)}`,
      'tips',
    )
    return ok(data)
  } catch (e) {
    return err(toError(e, 'No pudimos cargar tus tips fiscales.', 'getMyTips'))
  }
}

export async function getMyTip(id: number, rfc?: string | null): Promise<Result<TaxpayerTip, TipsError>> {
  try {
    const data = await fetchGet<TaxpayerTip>(`${API_ROUTES.TIPS.DETAIL(id)}${rfcQuery(rfc)}`, 'tips')
    return ok(data)
  } catch (e) {
    return err(toError(e, 'No pudimos cargar el tip.', 'getMyTip'))
  }
}

/** "Ya lo hice / No aplica". */
export async function dismissTip(id: number, rfc?: string | null): Promise<Result<TaxpayerTip, TipsError>> {
  try {
    const data = await fetchPost<TaxpayerTip>(`${API_ROUTES.TIPS.DISMISS(id)}${rfcQuery(rfc)}`, undefined, 'tips')
    return ok(data)
  } catch (e) {
    return err(toError(e, 'No pudimos descartar el tip.', 'dismissTip'))
  }
}

// ───────────────────────── Expediente (staff) ─────────────────────────

export async function getTaxpayerTips(taxpayerId: number): Promise<Result<TaxpayerTip[], TipsError>> {
  try {
    const data = await fetchGet<TaxpayerTip[]>(API_ROUTES.TAXPAYER_TIPS.LIST(taxpayerId), 'taxpayer_tips')
    return ok(data)
  } catch (e) {
    return err(toError(e, 'No pudimos cargar los tips del contribuyente.', 'getTaxpayerTips'))
  }
}

export async function evaluateTaxpayerTips(
  taxpayerId: number,
): Promise<Result<{ evaluation: TipEvaluationResult; tips: TaxpayerTip[] }, TipsError>> {
  try {
    const data = await fetchPost<{ evaluation: TipEvaluationResult; tips: TaxpayerTip[] }>(
      API_ROUTES.TAXPAYER_TIPS.EVALUATE(taxpayerId),
      undefined,
      'taxpayer_tips',
    )
    return ok(data)
  } catch (e) {
    return err(toError(e, 'No pudimos recalcular los tips.', 'evaluateTaxpayerTips'))
  }
}

// ───────────────────────── Catálogo (Fiscal.AdministrarTips) ─────────────────────────

export async function getTipCatalog(): Promise<Result<TipCatalogItem[], TipsError>> {
  try {
    const data = await fetchGet<TipCatalogItem[]>(API_ROUTES.TIPS.CATALOG, 'tips')
    return ok(data)
  } catch (e) {
    return err(toError(e, 'No pudimos cargar el catálogo de tips.', 'getTipCatalog'))
  }
}

export async function getTipCatalogOptions(): Promise<Result<TipCatalogOptions, TipsError>> {
  try {
    const data = await fetchGet<TipCatalogOptions>(API_ROUTES.TIPS.CATALOG_OPTIONS, 'tips')
    return ok(data)
  } catch (e) {
    return err(toError(e, 'No pudimos cargar las opciones del catálogo.', 'getTipCatalogOptions'))
  }
}

export async function saveTipCatalog(input: SaveTipCatalogInput): Promise<Result<TipCatalogItem, TipsError>> {
  try {
    const data = input.id
      ? await fetchPut<TipCatalogItem>(API_ROUTES.TIPS.CATALOG_ITEM(input.id), input, 'tips')
      : await fetchPost<TipCatalogItem>(API_ROUTES.TIPS.CATALOG, input, 'tips')
    return ok(data)
  } catch (e) {
    return err(toError(e, 'No pudimos guardar el tip.', 'saveTipCatalog'))
  }
}

export async function setTipCatalogActive(id: number, isActive: boolean): Promise<Result<TipCatalogItem, TipsError>> {
  try {
    const data = await fetchPatch<TipCatalogItem>(API_ROUTES.TIPS.CATALOG_ACTIVE(id), { isActive }, 'tips')
    return ok(data)
  } catch (e) {
    return err(toError(e, 'No pudimos cambiar el estado del tip.', 'setTipCatalogActive'))
  }
}

export async function previewTipTemplate(template: string): Promise<Result<string, TipsError>> {
  try {
    const data = await fetchPost<{ text: string }>(API_ROUTES.TIPS.CATALOG_PREVIEW, { template }, 'tips')
    return ok(data.text)
  } catch (e) {
    return err(toError(e, 'No pudimos generar la vista previa.', 'previewTipTemplate'))
  }
}
