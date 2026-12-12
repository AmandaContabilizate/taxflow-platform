'use client'

import { useQuery, useQueryClient } from '@tanstack/react-query'
import { useCallback } from 'react'
import { unwrap } from '@/features/declarations/hooks/useDeclarationQueries'
import { getSpecialDownloads } from '../actions/getSpecialDownloads.action'

export const specialDownloadKeys = {
  all: ['special-downloads'] as const,
  list: (q: string, page: number, pageSize: number) => ['special-downloads', 'list', q, page, pageSize] as const,
}

const HISTORY_STALE_MS = 15_000

export function useSpecialDownloads(params: { q: string; page: number; pageSize: number }) {
  return useQuery({
    queryKey: specialDownloadKeys.list(params.q, params.page, params.pageSize),
    queryFn: async () => unwrap(await getSpecialDownloads(params)),
    staleTime: HISTORY_STALE_MS,
    placeholderData: (prev) => prev,
  })
}

export function useInvalidateSpecialDownloads() {
  const queryClient = useQueryClient()
  return useCallback(
    () => queryClient.invalidateQueries({ queryKey: specialDownloadKeys.all }),
    [queryClient],
  )
}
