'use client'

import { Loader2, Sparkles } from 'lucide-react'
import { type CSSProperties, useState } from 'react'
import { sortTips, useMyTips } from '@/features/tips/hooks/useMyTips'
import { TIP_CATEGORY_LABEL, type TaxpayerTip, type TipCategory } from '@/features/tips/types'
import { DISPLAY } from '../constants'
import { HelpBox, Pill } from '../ui'
import { TipCard, severityAccent } from './tip-ui'

const LEAVE_MS = 180

/**
 * Pestaña "Para ti" (spec-tips-fiscales §6): tips dinámicos por régimen. El hero resume por severidad; las
 * tarjetas entran escalonadas; al descartar, la tarjeta se desvanece (LEAVE_MS) y luego sale de la lista.
 */
export function ParaTiTab({ openTip }: { openTip: (tipId: number) => void }) {
  const { tips, loaded, loading, error, dismiss } = useMyTips()
  const [leaving, setLeaving] = useState<Set<number>>(() => new Set())

  const onDismiss = (tip: TaxpayerTip) => {
    setLeaving((prev) => new Set(prev).add(tip.id))
    window.setTimeout(async () => {
      await dismiss(tip.id)
      setLeaving((prev) => {
        const next = new Set(prev)
        next.delete(tip.id)
        return next
      })
    }, LEAVE_MS)
  }

  const sorted = sortTips(tips)
  const groups = new Map<TipCategory, TaxpayerTip[]>()
  for (const t of sorted) {
    const list = groups.get(t.category) ?? []
    list.push(t)
    groups.set(t.category, list)
  }
  const counts = {
    alertas: sorted.filter((t) => t.severity === 3).length,
    recomendaciones: sorted.filter((t) => t.severity === 2).length,
    info: sorted.filter((t) => t.severity === 1).length,
  }
  const ready = loaded && !loading
  let index = 0

  return (
    <>
      <div
        className="tip-hero rounded-3xl p-7 lg:p-8"
        style={{ background: 'var(--hero-ink-soft)', border: '1px solid var(--border)' }}
      >
        {ready && sorted.length > 0 && <div className="tip-hero-sweep" aria-hidden="true" />}
        <div className="relative">
          <Pill kind="ink">Hecho para ti</Pill>
          <div
            key={ready ? `n${sorted.length}` : 'loading'}
            className="tip-count text-[30px] lg:text-[38px] font-extrabold tracking-tight leading-tight mt-4"
            style={DISPLAY}
          >
            {!ready ? 'Revisando tu información…' : sorted.length === 0 ? 'Todo en orden' : `${sorted.length === 1 ? '1 tip' : `${sorted.length} tips`} para ti`}
          </div>
          <div className="text-[14.5px] mt-3 leading-relaxed max-w-[620px]" style={{ color: 'var(--ink-700)' }}>
            Revisamos tus facturas, declaraciones y datos del SAT según tu régimen y te decimos qué puedes mejorar. Se
            actualizan cada vez que procesamos un mes.
          </div>
          {ready && sorted.length > 0 && (
            <div className="flex flex-wrap gap-2 mt-5">
              {counts.alertas > 0 && <SeverityChip i={0} accent={severityAccent(3)} label={counts.alertas === 1 ? '1 alerta' : `${counts.alertas} alertas`} />}
              {counts.recomendaciones > 0 && (
                <SeverityChip i={1} accent={severityAccent(2)} label={counts.recomendaciones === 1 ? '1 recomendación' : `${counts.recomendaciones} recomendaciones`} />
              )}
              {counts.info > 0 && <SeverityChip i={2} accent={severityAccent(1)} label={counts.info === 1 ? '1 para saber' : `${counts.info} para saber`} />}
            </div>
          )}
        </div>
      </div>

      {error && (
        <div className="rounded-2xl p-4 text-[13.5px]" style={{ background: 'var(--coral-soft)', color: 'var(--violet-ink)' }}>
          {error}
        </div>
      )}

      {loading && !loaded && (
        <div className="flex items-center gap-2 text-[13.5px]" style={{ color: 'var(--ink-500)' }}>
          <Loader2 size={16} className="animate-spin" /> Cargando tus tips…
        </div>
      )}

      {ready && sorted.length === 0 && !error && (
        <div
          className="tip-enter rounded-3xl p-6 flex items-start gap-4"
          style={{ background: 'var(--card)', border: '1px solid var(--border)' }}
        >
          <div className="w-12 h-12 rounded-2xl flex items-center justify-center flex-shrink-0" style={{ background: 'var(--brand-50)', color: 'var(--brand-700)' }}>
            <Sparkles size={22} />
          </div>
          <div>
            <div className="text-[17px] font-extrabold tracking-tight" style={DISPLAY}>
              No tenemos recomendaciones este mes
            </div>
            <div className="text-[13.5px] mt-1 leading-relaxed" style={{ color: 'var(--ink-500)' }}>
              Cuando procesemos tus siguientes facturas o cambie algo en tu situación, aquí aparecerán.
            </div>
          </div>
        </div>
      )}

      {[...groups.entries()].map(([category, list]) => (
        <div key={category}>
          <div className="flex items-center gap-2 mb-3">
            <div className="text-[15px] font-bold" style={{ color: 'var(--ink-700)' }}>
              {TIP_CATEGORY_LABEL[category]}
            </div>
            <span className="text-[12px] font-bold px-2 py-0.5 rounded-full" style={{ background: 'var(--ink-50)', color: 'var(--ink-500)' }}>
              {list.length}
            </span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {list.map((tip) => (
              <TipCard
                key={tip.id}
                tip={tip}
                index={index++}
                leaving={leaving.has(tip.id)}
                onOpen={(t) => openTip(t.id)}
                onDismiss={onDismiss}
              />
            ))}
          </div>
        </div>
      ))}

      <HelpBox>
        Estos tips se arman con tus facturas y declaraciones; no sustituyen la revisión de tu contador. Si algo no aplica
        a tu caso, márcalo con "Ya lo hice / No aplica" y no te lo volveremos a mostrar este mes.
      </HelpBox>
    </>
  )
}

function SeverityChip({ i, accent, label }: { i: number; accent: string; label: string }) {
  return (
    <span
      className="tip-chip inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-[12.5px] font-bold"
      style={{ background: 'var(--card)', border: '1px solid var(--border)', color: 'var(--ink-900)', '--tip-i': i } as CSSProperties}
    >
      <span className="w-2 h-2 rounded-full" style={{ background: accent }} />
      {label}
    </span>
  )
}
