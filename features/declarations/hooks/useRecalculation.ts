'use client'

import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { createFixedAsset } from '@/features/fixed-assets/actions/createFixedAsset.action'
import { disponibleDesde } from '@/components/dashboard/operaciones/recalc-cooldown-notice'
import { recalculateDeclaration } from '../actions/recalculateDeclaration.action'
import { declarationKeys } from './declarationQueryKeys'
import { useRecalcAvailability } from './useDeclarationQueries'
import type { ClassificationAdjustment, RecalcScopeState, RecalculationResult } from '../types'

interface Target {
  /**
   * Declaración que se está viendo. Viaja en el body para que el back escriba en
   * ella y no en la "vigente" del periodo (las complementarias comparten periodo).
   */
  declarationId: number
  rfc: string
  fiscalYear: number
  periodValueId: number | null | undefined
  /** Código SAT del régimen ("625", "626", …), no el Id interno. */
  regimeSatCode: string | null | undefined
}

/**
 * Estado del botón "Recalcular". El cálculo baja y parsea los XML del blob, así
 * que puede tardar minutos: se lleva un contador de segundos para que el spinner
 * no parezca colgado.
 *
 * El contador NO vive aquí como estado: este hook lo usa el detalle completo y
 * cada tick re-renderizaba la pantalla entera (con la pestaña Recálculo y todas sus
 * filas). Se expone `startedAt` y `<RecalcSeconds>` lleva el intervalo en su propio
 * componente; lo único que se repinta cada segundo es ese número.
 */
export function useRecalculation(
  target: Target,
  /** Se llama tras cada recálculo exitoso: la pantalla recarga /general, bitácora y pestañas. */
  onSuccess?: (result: RecalculationResult) => void,
) {
  const [running, setRunning] = useState(false)
  /** Instante en que arrancó la corrida en curso (ms). `null` si nunca ha corrido. */
  const [startedAt, setStartedAt] = useState<number | null>(null)
  const [result, setResult] = useState<RecalculationResult | null>(null)
  const [error, setError] = useState<string | null>(null)
  const runningRef = useRef(false)
  const queryClient = useQueryClient()
  const availability = useRecalcAvailability(target.declarationId).data
  // Solo bloquea el Recalcular completo (sin ajustes): el que vuelve a llamar a Claude.
  const cooldown =
    availability && !availability.puedeRecalcular &&
    (!availability.disponibleDesdeUtc || Date.parse(availability.disponibleDesdeUtc) > Date.now())
      ? availability
      : null
  const cooldownRef = useRef(cooldown)
  cooldownRef.current = cooldown

  // Al vencer el límite se refresca la disponibilidad para que el botón se rehabilite solo.
  const disponibleDesdeUtc = availability?.disponibleDesdeUtc
  useEffect(() => {
    if (!disponibleDesdeUtc) return
    const ms = Date.parse(disponibleDesdeUtc) - Date.now()
    if (Number.isNaN(ms) || ms <= 0) return
    const id = setTimeout(
      () => void queryClient.invalidateQueries({ queryKey: declarationKeys.recalcCanRun(target.declarationId) }),
      Math.min(ms + 1000, 2_147_483_647),
    )
    return () => clearTimeout(id)
  }, [disponibleDesdeUtc, queryClient, target.declarationId])
  // Ajustes pendientes y su alcance, por UUID. Viven aquí y no en la pestaña: la pestaña se
  // desmonta al cambiar de tab y el contador perdía lo que había corregido sin mandarlo.
  const [adjustments, setAdjustments] = useState<Record<string, ClassificationAdjustment>>({})
  const [scopeByUuid, setScopeByUuid] = useState<Record<string, RecalcScopeState>>({})
  // 612: gastos que el contador pidió registrar como activo fijo (UUID → FixedAssetType.Code). Se
  // dan de alta ANTES del recálculo para que esa misma corrida cree la capa y saque el monto de
  // compras y gastos; la depreciación empieza el mes siguiente.
  const [assetMarks, setAssetMarks] = useState<Record<string, string>>({})

  // El callback llega como función inline: se guarda en un ref para no reconstruir `run`.
  const onSuccessRef = useRef(onSuccess)
  useEffect(() => {
    onSuccessRef.current = onSuccess
  })

  // Al cambiar de declaración el resultado anterior ya no aplica: las tarjetas
  // pintaban los totales de la otra declaración.
  useEffect(() => {
    setResult(null)
    setError(null)
  }, [target.declarationId])

  const ready = Boolean(target.rfc && target.periodValueId && target.regimeSatCode)

  const run = useCallback(
    async (adjustments: ClassificationAdjustment[] = [], assets: { uuid: string; assetTypeCode: string }[] = []) => {
      if (runningRef.current) return
      const limite = adjustments.length === 0 ? cooldownRef.current : null
      const mensajeLimite = limite
        ? `Para evitar costos excesivos en Claude, esta declaración solo se puede recalcular una vez cada ${limite.horasEntreRecalculos} horas.` +
          (disponibleDesde(limite.disponibleDesdeUtc)
            ? ` Podrás recalcular a partir de las ${disponibleDesde(limite.disponibleDesdeUtc)}.`
            : '')
        : null
      if (mensajeLimite && assets.length === 0) {
        setError(mensajeLimite)
        return
      }
      if (!ready) {
        setError('La declaración no tiene periodo o régimen asignado: no se puede recalcular.')
        return
      }

      runningRef.current = true
      setStartedAt(Date.now())
      setRunning(true)
      setError(null)

      // Sin este try, un fallo de la llamada a la server action (red, timeout del balanceador,
      // deploy nuevo) rechazaba la promesa: el spinner se quedaba contando para siempre y los
      // clics siguientes salían en silencio por el `runningRef`.
      try {
        for (const a of assets) {
          const created = await createFixedAsset({
            rfc: target.rfc,
            declarationId: target.declarationId,
            invoiceUuid: a.uuid,
            assetTypeCode: a.assetTypeCode,
          })
          // Ya era activo (confirmado, sugerido o descartado): no se duplica; se cambia en Gastos.
          if (!created.success && created.error.code !== 'FIXED_ASSET_ALREADY_EXISTS') {
            setError(`No se pudo registrar como activo fijo el comprobante ${a.uuid}: ${created.error.message}`)
            return
          }
          setAssetMarks((prev) => {
            const { [a.uuid]: _drop, ...rest } = prev
            return rest
          })
        }

        if (mensajeLimite) {
          setError(`Los activos fijos quedaron registrados. ${mensajeLimite}`)
          return
        }

        const res = await recalculateDeclaration({
          declarationId: target.declarationId,
          rfc: target.rfc,
          fiscalYear: target.fiscalYear,
          periodValueId: target.periodValueId!,
          regimeCode: target.regimeSatCode!,
          adjustments,
        })
        if (adjustments.length === 0) {
          void queryClient.invalidateQueries({ queryKey: declarationKeys.recalcCanRun(target.declarationId) })
        }
        if (res.success) {
          setResult(res.value)
          // Solo dejan de estar pendientes los ajustes que el back confirmó. El recálculo sin
          // ajustes (botón del encabezado) ya no borra lo que el contador tenía por mandar.
          const applied = new Set(res.value.appliedAdjustments.map((u) => u.toUpperCase()))
          if (applied.size > 0) {
            const keep = <T,>(prev: Record<string, T>) =>
              Object.fromEntries(Object.entries(prev).filter(([uuid]) => !applied.has(uuid.toUpperCase())))
            setAdjustments(keep)
            setScopeByUuid(keep)
          }
          onSuccessRef.current?.(res.value)
        } else {
          setError(res.error.message)
        }
      } catch {
        setError(
          'Se perdió la conexión mientras se recalculaba. El cálculo pudo haber terminado en el servidor: recarga la declaración antes de volver a intentarlo.',
        )
      } finally {
        runningRef.current = false
        setRunning(false)
      }
    },
    [ready, queryClient, target.declarationId, target.rfc, target.fiscalYear, target.periodValueId, target.regimeSatCode],
  )

  // Identidad estable: `RecalculoTab` va con `React.memo` y recibe este objeto entero.
  return useMemo(
    () => ({
      running,
      startedAt,
      result,
      error,
      ready,
      cooldown,
      run,
      adjustments,
      setAdjustments,
      scopeByUuid,
      setScopeByUuid,
      assetMarks,
      setAssetMarks,
    }),
    [running, startedAt, result, error, ready, cooldown, run, adjustments, scopeByUuid, assetMarks],
  )
}

export type Recalculation = ReturnType<typeof useRecalculation>
