'use client'

import type { CSSProperties } from 'react'
import { AlertTriangle, CheckCircle2, ChevronRight, Info, Lightbulb } from 'lucide-react'
import { TIP_CATEGORY_LABEL, type TaxpayerTip, type TipSeverity } from '@/features/tips/types'
import { Badge, type BadgeKind } from '../ui'

// Piezas compartidas de Tips fiscales (spec-tips-fiscales §6): tarjeta del cliente, insignias y formato.
// Motion en app/globals.css (.tip-*): entrada escalonada por --tip-i, respuesta al clic, salida al descartar.

export function severityBadgeKind(severity: TipSeverity): BadgeKind {
  if (severity === 3) return 'coral'
  if (severity === 2) return 'amber'
  return 'sky'
}

/** Color de acento (franja y tile) por severidad. */
export function severityAccent(severity: TipSeverity): string {
  if (severity === 3) return 'var(--coral)'
  if (severity === 2) return 'var(--amber)'
  return 'var(--brand-500)'
}

export function severityIconStyle(severity: TipSeverity): CSSProperties {
  if (severity === 3) return { background: 'var(--coral-soft)', color: 'var(--coral)' }
  if (severity === 2) return { background: 'var(--amber-soft)', color: 'var(--amber)' }
  return { background: 'var(--brand-50)', color: 'var(--brand-700)' }
}

export function SeverityIcon({ severity, size = 20 }: { severity: TipSeverity; size?: number }) {
  if (severity === 3) return <AlertTriangle size={size} />
  if (severity === 2) return <Lightbulb size={size} />
  return <Info size={size} />
}

export function severityLabel(severity: TipSeverity): string {
  if (severity === 3) return 'Alerta'
  if (severity === 2) return 'Recomendación'
  return 'Para saber'
}

export const MXN = new Intl.NumberFormat('es-MX', { style: 'currency', currency: 'MXN' })

export function formatDate(iso: string): string {
  const ymd = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso)
  const d = ymd ? new Date(+ymd[1], +ymd[2] - 1, +ymd[3]) : new Date(iso)
  if (Number.isNaN(d.getTime())) return iso
  return d.toLocaleDateString('es-MX', { day: 'numeric', month: 'long', year: 'numeric' })
}

interface TipCardProps {
  tip: TaxpayerTip
  onOpen: (tip: TaxpayerTip) => void
  onDismiss?: (tip: TaxpayerTip) => void
  compact?: boolean
  /** Posición para la entrada escalonada (45 ms por tarjeta). */
  index?: number
  /** true mientras se descarta: la tarjeta se desvanece antes de salir de la lista. */
  leaving?: boolean
}

export function TipCard({ tip, onOpen, onDismiss, compact = false, index = 0, leaving = false }: TipCardProps) {
  const cfdis = tip.payload?.cfdis?.length ?? 0
  return (
    <div
      className="tip-card tip-enter rounded-3xl p-5 pl-6 flex flex-col gap-3"
      data-leaving={leaving ? '1' : undefined}
      style={
        {
          background: 'var(--card)',
          border: '1px solid var(--border)',
          boxShadow: 'var(--sh-1)',
          '--tip-i': index,
          '--tip-accent': severityAccent(tip.severity),
        } as CSSProperties
      }
    >
      <div className="flex items-center justify-between gap-3">
        <div className="tip-icon w-11 h-11 rounded-xl flex items-center justify-center flex-shrink-0" style={severityIconStyle(tip.severity)}>
          <SeverityIcon severity={tip.severity} />
        </div>
        <div className="flex gap-1.5 flex-wrap justify-end">
          <Badge kind={severityBadgeKind(tip.severity)}>{severityLabel(tip.severity)}</Badge>
          {!compact && <Badge>{TIP_CATEGORY_LABEL[tip.category]}</Badge>}
        </div>
      </div>
      <button type="button" onClick={() => onOpen(tip)} className="text-left">
        <div className="font-bold text-[15px] leading-tight">{tip.title}</div>
        <div
          className="text-[13px] mt-1.5 leading-relaxed"
          style={{
            color: 'var(--ink-500)',
            display: '-webkit-box',
            WebkitLineClamp: compact ? 2 : 4,
            WebkitBoxOrient: 'vertical',
            overflow: 'hidden',
          }}
        >
          {tip.text}
        </div>
      </button>
      <div className="flex items-center justify-between gap-2 mt-auto flex-wrap">
        <button
          type="button"
          onClick={() => onOpen(tip)}
          className="ui-press text-[12.5px] font-bold flex items-center gap-1 rounded-lg px-1 -mx-1"
          style={{ color: 'var(--brand-700)' }}
        >
          {cfdis > 0 ? `Ver ${cfdis === 1 ? '1 factura' : `${cfdis} facturas`}` : 'Ver detalle'} <ChevronRight size={13} />
        </button>
        {onDismiss && tip.status === 1 && (
          <button
            type="button"
            onClick={() => onDismiss(tip)}
            className="ui-press text-[12px] font-bold flex items-center gap-1 rounded-lg px-1 -mx-1"
            style={{ color: 'var(--ink-500)' }}
            title="Quitar este tip: ya lo hiciste o no aplica"
          >
            <CheckCircle2 size={13} /> Ya lo hice / No aplica
          </button>
        )}
      </div>
    </div>
  )
}
