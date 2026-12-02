'use client'

import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useCallback } from 'react'
import { unwrap } from '@/features/declarations/hooks/useDeclarationQueries'
import { getRegimeCancellationCredits } from '../actions/getRegimeCancellationCredits.action'
import { getRegimeCancellationOptions } from '../actions/getRegimeCancellationOptions.action'
import { getRegimeCancellationTaxpayers } from '../actions/getRegimeCancellationTaxpayers.action'
import type { RegimeCancellationStatusFilter } from '../types'

/** Todo cuelga de `['regime-cancellations']` para invalidarlo junto tras un canje. */
export const regimeCancellationKeys = {
  all: ['regime-cancellations'] as const,
  taxpayers: (status: RegimeCancellationStatusFilter, q: string, page: number, pageSize: number) =>
    ['regime-cancellations', 'taxpayers', status, q, page, pageSize] as const,
  credits: (taxpayerId: number) => ['regime-cancellations', 'credits', taxpayerId] as const,
  options: (declarationId: number) => ['regime-cancellations', 'options', declarationId] as const,
}

const DATA_STALE_MS = 30_000

/** Maestro paginado; `q` ya viene "debounceado" por la pantalla. */
export function useRegimeCancellationTaxpayers(params: {
  status: RegimeCancellationStatusFilter
  q: string
  page: number
  pageSize: number
}) {
  return useQuery({
    queryKey: regimeCancellationKeys.taxpayers(params.status, params.q, params.page, params.pageSize),
    queryFn: async () => unwrap(await getRegimeCancellationTaxpayers(params)),
    staleTime: DATA_STALE_MS,
    placeholderData: (prev) => prev,
  })
}

export function useRegimeCancellationCredits(taxpayerId: number | null) {
  return useQuery({
    queryKey: regimeCancellationKeys.credits(taxpayerId ?? 0),
    queryFn: async () => unwrap(await getRegimeCancellationCredits(taxpayerId as number)),
    enabled: taxpayerId != null,
    staleTime: 0,
  })
}

/** Las opciones dependen de la fecha y de lo ya cubierto: cada apertura las recalcula. */
export function useRegimeCancellationOptions(declarationId: number | null) {
  return useQuery({
    queryKey: regimeCancellationKeys.options(declarationId ?? 0),
    queryFn: async () => unwrap(await getRegimeCancellationOptions(declarationId as number)),
    enabled: declarationId != null,
    staleTime: 0,
    gcTime: 0,
  })
}

export function useInvalidateRegimeCancellations() {
  const queryClient = useQueryClient()
  return useCallback(
    () => queryClient.invalidateQueries({ queryKey: regimeCancellationKeys.all }),
    [queryClient],
  )
}
