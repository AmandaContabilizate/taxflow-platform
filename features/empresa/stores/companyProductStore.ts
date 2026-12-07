'use client'

import { useEffect, useSyncExternalStore } from 'react'
import { getMyCompanySummary } from '@/features/empresa/actions/getMyCompanySummary.action'
import type { CompanyProductKind } from '@/features/empresa/types'

/**
 * Producto del perfil de la empresa del usuario (spec-vista-empresarial-empleados §6): decide qué opciones de
 * MI EMPRESA pinta el sidebar. Se lee una vez por sesión de página con el mismo resumen que carga la pantalla
 * Resumen; no viaja en el token, así un cambio de producto no obliga a reiniciar sesión. Solo se consulta cuando
 * el usuario tiene algún claim Empresa.* (los internos eligen empresa en Empresas y no usan este store).
 */
interface ProductState {
  product: CompanyProductKind | null
  loaded: boolean
  loading: boolean
}

let state: ProductState = { product: null, loaded: false, loading: false }
const listeners = new Set<() => void>()

function emit() {
  for (const l of listeners) l()
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

function getSnapshot(): ProductState {
  return state
}

const SERVER_SNAPSHOT: ProductState = { product: null, loaded: false, loading: false }

function getServerSnapshot(): ProductState {
  return SERVER_SNAPSHOT
}

async function load() {
  if (state.loaded || state.loading) return
  state = { ...state, loading: true }
  emit()
  try {
    const res = await getMyCompanySummary()
    state = { product: res.success ? (res.value.resumen.product ?? 1) : null, loaded: true, loading: false }
  } catch (e) {
    console.error('[companyProductStore] getMyCompanySummary falló:', e)
    state = { product: null, loaded: true, loading: false }
  }
  emit()
}

/** Para que la pantalla Resumen comparta lo que ya cargó y el menú se actualice sin otra llamada. */
export function setCompanyProduct(product: CompanyProductKind | null | undefined) {
  state = { product: product ?? 1, loaded: true, loading: false }
  emit()
}

export function useCompanyProduct(shouldLoad: boolean): CompanyProductKind | null {
  const snap = useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot)
  useEffect(() => {
    if (shouldLoad) void load()
  }, [shouldLoad])
  return snap.product
}

export function hasCompanyClaims(permissions: string[] | undefined): boolean {
  return (permissions ?? []).some((p) => p.startsWith('Empresa.'))
}
