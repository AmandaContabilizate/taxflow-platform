'use client'

import { useCallback, useEffect, useState } from 'react'
import { useSelectedRfc } from '@/features/taxpayers/stores/rfcStore'
import { dismissTip, getMyTips } from '../actions/tips.action'
import type { TaxpayerTip } from '../types'

/**
 * Tips vigentes del RFC seleccionado (spec-tips-fiscales §6). Compartido por la tarjeta de Inicio y la
 * pestaña "Para ti"; `dismiss` quita el tip de la lista sin recargar.
 */
export function useMyTips(todos = false) {
  const selectedRfc = useSelectedRfc()
  const [tips, setTips] = useState<TaxpayerTip[] | null>(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async () => {
    if (!selectedRfc) {
      setTips([])
      return
    }
    setLoading(true)
    const res = await getMyTips(selectedRfc, todos)
    if (res.success) {
      setTips(res.value)
      setError(null)
    } else {
      setError(res.error.message)
      setTips([])
    }
    setLoading(false)
  }, [selectedRfc, todos])

  useEffect(() => {
    void load()
  }, [load])

  const dismiss = useCallback(
    async (id: number) => {
      const res = await dismissTip(id, selectedRfc)
      if (res.success) {
        setTips((prev) => (prev ?? []).map((t) => (t.id === id ? res.value : t)).filter((t) => todos || t.status === 1))
      }
      return res
    },
    [selectedRfc, todos],
  )

  return { tips: tips ?? [], loaded: tips !== null, loading, error, reload: load, dismiss }
}

/** Orden de la pantalla: severidad desc, luego categoría. */
export function sortTips(tips: TaxpayerTip[]): TaxpayerTip[] {
  return [...tips].sort((a, b) => b.severity - a.severity || a.category - b.category || a.title.localeCompare(b.title))
}
