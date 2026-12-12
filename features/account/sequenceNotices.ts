/**
 * Avisos del carrito por el modo secuencial de regularizaciones (hoy solo el régimen 612).
 *
 * En el 612 la declaración del mes N consume los saldos que el SAT reporta de N-1 y anteriores, así que las
 * regularizaciones de ese régimen no pueden presentarse todas a la vez sin riesgo: el contribuyente elige, tras
 * pagar, entre "de golpe" y "esperar". Aquí solo se AVISA; la autoridad es el backend (hay varias puertas de compra).
 *
 * Los regímenes secuenciales llegan del back (`catalog.sequentialRegimeIds`): el front no escribe "612".
 */
import type { Plan, PlansCatalog, RegularizationPlan } from './types'

type CatalogLike = Pick<PlansCatalog, 'sequentialRegimeIds' | 'regularizations'>

/**
 * Textos de aviso para el carrito actual (vacío = nada que avisar).
 *
 * - Dos o más regularizaciones de un mismo régimen secuencial: se presentan en orden y tendrá que elegir.
 * - Un plan multirrégimen que incluye un régimen secuencial con meses atrasados: ese régimen no se activa hasta
 *   regularizar (sus declaraciones nacen "En espera"); los demás regímenes del plan corren normal.
 */
export function sequenceCartNotices(
  catalog: CatalogLike,
  selectedRegularizations: RegularizationPlan[],
  selectedPlan: Plan | null,
): string[] {
  const sequential = new Set(catalog.sequentialRegimeIds)
  if (sequential.size === 0) return []

  const notices: string[] = []

  const byRegime = new Map<number, RegularizationPlan[]>()
  for (const r of selectedRegularizations) {
    if (!r.requiresSequence || r.taxRegimeId == null || !sequential.has(r.taxRegimeId)) continue
    byRegime.set(r.taxRegimeId, [...(byRegime.get(r.taxRegimeId) ?? []), r])
  }
  for (const regs of byRegime.values()) {
    if (regs.length < 2) continue
    const regime = regs[0].taxRegimeName || 'este régimen'
    notices.push(
      `Elegiste ${regs.length} declaraciones atrasadas de ${regime}. En este régimen cada mes necesita que el anterior ` +
        `esté presentado (y pagado, si resulta saldo a pagar). Al pagar te preguntaremos si prefieres que las ` +
        `presentemos todas de golpe o esperar a que cada una se presente y pague antes de seguir con la siguiente; ` +
        `esa elección no se puede cambiar.`,
    )
  }

  const targets = selectedPlan?.targetRegimeIds ?? []
  if (selectedPlan && new Set(targets).size > 1) {
    for (const id of new Set(targets)) {
      if (!sequential.has(id)) continue
      const pending = catalog.regularizations.find((r) => r.taxRegimeId === id)
      if (!pending && !byRegime.has(id)) continue
      const regime = pending?.taxRegimeName ?? byRegime.get(id)?.[0]?.taxRegimeName ?? 'ese régimen'
      notices.push(
        `Tu plan incluye ${regime}, y tienes declaraciones atrasadas de ese régimen sin presentar. Las declaraciones de ` +
          `${regime} de tu plan no se activarán hasta que las regularices; las de tus otros regímenes corren normal.`,
      )
    }
  }

  return notices
}
