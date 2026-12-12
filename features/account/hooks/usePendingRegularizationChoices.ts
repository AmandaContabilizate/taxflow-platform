'use client'

import { useQuery } from '@tanstack/react-query'
import { getPendingRegularizationChoices } from '../actions/getPendingRegularizationChoices.action'
import type { PendingRegularizationChoice } from '../types'

/** Sondeo lento: un pago SPEI/OXXO confirma por webhook cuando el usuario ya está en el dashboard. */
const POLL_MS = 60_000

export const PENDING_REGULARIZATION_CHOICES_KEY = ['account', 'regularization-choice', 'pending'] as const

/**
 * Elecciones de modo (esperar / de golpe) pendientes del usuario. El diálogo no cerrable del dashboard vive
 * mientras la lista no esté vacía. Un error de red no bloquea nada: sin datos no se muestra el diálogo.
 */
export function usePendingRegularizationChoices(enabled = true) {
  const query = useQuery({
    queryKey: PENDING_REGULARIZATION_CHOICES_KEY,
    enabled,
    staleTime: 30_000,
    refetchInterval: enabled ? POLL_MS : false,
    refetchOnWindowFocus: true,
    queryFn: async (): Promise<PendingRegularizationChoice[]> => {
      const res = await getPendingRegularizationChoices()
      if (!res.success) throw new Error(res.error.message)
      return res.value
    },
  })

  return {
    pending: query.data ?? [],
    loading: query.isLoading,
    refetch: query.refetch,
  }
}
