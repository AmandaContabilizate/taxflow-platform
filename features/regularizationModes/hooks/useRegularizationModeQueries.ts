'use client'

import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useCallback } from 'react'
import { unwrap } from '@/features/declarations/hooks/useDeclarationQueries'
import { getPendingRegularizationChoices } from '../actions/getPendingRegularizationChoices.action'
import { getRegularizationModeHistory } from '../actions/getRegularizationModeHistory.action'
import { getRegularizationModes } from '../actions/getRegularizationModes.action'
import { previewRegularizationModeChange } from '../actions/previewRegularizationModeChange.action'
import type { RegularizationModeName } from '../types'

/** Todo cuelga de `['regularization-modes']` para invalidarlo junto tras un cambio. */
export const regularizationModeKeys = {
  all: ['regularization-modes'] as const,
  list: (rfc: string, mode: string, onlyChanged: boolean, page: number, pageSize: number) =>
    ['regularization-modes', 'list', rfc, mode, onlyChanged, page, pageSize] as const,
  pending: (rfc: string) => ['regularization-modes', 'pending', rfc] as const,
  history: (saleId: number, taxRegimeId: number) => ['regularization-modes', 'history', saleId, taxRegimeId] as const,
  preview: (saleId: number, taxRegimeId: number, mode: string) =>
    ['regularization-modes', 'preview', saleId, taxRegimeId, mode] as const,
}

const DATA_STALE_MS = 30_000

/** Maestro paginado; `rfc` ya viene "debounceado" por la pantalla. */
export function useRegularizationModes(params: {
  rfc: string
  mode: string
  onlyChanged: boolean
  page: number
  pageSize: number
}) {
  return useQuery({
    queryKey: regularizationModeKeys.list(params.rfc, params.mode, params.onlyChanged, params.page, params.pageSize),
    queryFn: async () => unwrap(await getRegularizationModes(params)),
    staleTime: DATA_STALE_MS,
    placeholderData: (prev) => prev,
  })
}

export function usePendingRegularizationChoices(rfc: string, enabled = true) {
  return useQuery({
    queryKey: regularizationModeKeys.pending(rfc),
    queryFn: async () => unwrap(await getPendingRegularizationChoices(rfc)),
    enabled,
    staleTime: DATA_STALE_MS,
    placeholderData: (prev) => prev,
  })
}

export function useRegularizationModeHistory(target: { saleId: number; taxRegimeId: number } | null) {
  return useQuery({
    queryKey: regularizationModeKeys.history(target?.saleId ?? 0, target?.taxRegimeId ?? 0),
    queryFn: async () => unwrap(await getRegularizationModeHistory(target!.saleId, target!.taxRegimeId)),
    enabled: target != null,
    staleTime: 0,
  })
}

/** El impacto depende del estatus de cada mes en ese momento: cada apertura lo recalcula. */
export function useRegularizationModeChangePreview(
  target: { saleId: number; taxRegimeId: number; mode: RegularizationModeName } | null,
) {
  return useQuery({
    queryKey: regularizationModeKeys.preview(target?.saleId ?? 0, target?.taxRegimeId ?? 0, target?.mode ?? ''),
    queryFn: async () => unwrap(await previewRegularizationModeChange(target!.saleId, target!.taxRegimeId, target!.mode)),
    enabled: target != null,
    staleTime: 0,
    gcTime: 0,
  })
}

export function useInvalidateRegularizationModes() {
  const queryClient = useQueryClient()
  return useCallback(
    () => queryClient.invalidateQueries({ queryKey: regularizationModeKeys.all }),
    [queryClient],
  )
}
