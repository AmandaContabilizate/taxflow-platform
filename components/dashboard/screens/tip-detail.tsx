'use client'

import { useEffect, useState } from 'react'
import { ArrowUpRight, CheckCircle2, ChevronLeft, Loader2, MessageCircle } from 'lucide-react'
import { useSelectedRfc } from '@/features/taxpayers/stores/rfcStore'
import { dismissTip, getMyTip } from '@/features/tips/actions/tips.action'
import { TIP_CATEGORY_LABEL, type TaxpayerTip } from '@/features/tips/types'
import { DISPLAY } from '../constants'
import { MXN, SeverityIcon, formatDate, severityBadgeKind, severityIconStyle, severityLabel } from '../tips/tip-ui'
import type { GoFn, Screen } from '../types'
import { Badge, Btn, Card, VideoSlot } from '../ui'

interface Props {
  go: GoFn
  /** Id del tip (?tip=). Sin id se muestra la lección estática de siempre. */
  tipId?: number | null
}

export function TipDetailScreen({ go, tipId }: Props) {
  if (tipId) return <TipDetail go={go} tipId={tipId} />
  return <LessonDetail go={go} />
}

const CLIENT_SCREENS = new Set<string>(['facturas', 'declaraciones', 'estatussat', 'diagnostico', 'documentos', 'plan', 'vista-fiscal'])

/** Detalle de un tip dinámico (spec-tips-fiscales §6): texto, CFDIs que lo sustentan y acción. */
function TipDetail({ go, tipId }: { go: GoFn; tipId: number }) {
  const selectedRfc = useSelectedRfc()
  const [tip, setTip] = useState<TaxpayerTip | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    let alive = true
    setLoading(true)
    getMyTip(tipId, selectedRfc).then((res) => {
      if (!alive) return
      if (res.success) {
        setTip(res.value)
        setError(null)
      } else {
        setError(res.error.message)
      }
      setLoading(false)
    })
    return () => {
      alive = false
    }
  }, [tipId, selectedRfc])

  const onDismiss = async () => {
    if (!tip) return
    setBusy(true)
    const res = await dismissTip(tip.id, selectedRfc)
    if (res.success) setTip(res.value)
    setBusy(false)
  }

  const back = (
    <button
      type="button"
      onClick={() => go('aprende')}
      className="inline-flex items-center gap-1.5 text-[13px] font-bold w-fit"
      style={{ color: 'var(--ink-500)' }}
    >
      <ChevronLeft size={16} /> Volver a tips fiscales
    </button>
  )

  if (loading) {
    return (
      <div className="ui-section-enter flex flex-col gap-5">
        {back}
        <div className="flex items-center gap-2 text-[13.5px]" style={{ color: 'var(--ink-500)' }}>
          <Loader2 size={16} className="animate-spin" /> Cargando el tip…
        </div>
      </div>
    )
  }

  if (!tip) {
    return (
      <div className="ui-section-enter flex flex-col gap-5">
        {back}
        <div className="rounded-2xl p-5 text-[13.5px]" style={{ background: 'var(--ink-50)', color: 'var(--ink-500)' }}>
          {error ?? 'Este tip ya no está disponible.'}
        </div>
      </div>
    )
  }

  const cfdis = tip.payload?.cfdis ?? []
  const lineas = tip.payload?.lineas ?? []
  const actionScreen = tip.actionScreen && CLIENT_SCREENS.has(tip.actionScreen) ? (tip.actionScreen as Screen) : null

  return (
    <div className="ui-section-enter flex flex-col gap-5">
      {back}

      <div className="flex gap-2 flex-wrap items-center">
        <Badge kind={severityBadgeKind(tip.severity)}>{severityLabel(tip.severity)}</Badge>
        <Badge>{TIP_CATEGORY_LABEL[tip.category]}</Badge>
        {tip.status === 3 && <Badge kind="default">Descartado</Badge>}
        {tip.status === 2 && <Badge kind="brand">Resuelto</Badge>}
      </div>

      <div className="flex items-start gap-4">
        <div className="w-12 h-12 rounded-2xl flex items-center justify-center flex-shrink-0" style={severityIconStyle(tip.severity)}>
          <SeverityIcon severity={tip.severity} size={22} />
        </div>
        <div className="text-[28px] lg:text-[36px] font-extrabold tracking-tight leading-tight" style={DISPLAY}>
          {tip.title}
        </div>
      </div>

      <div className="text-[15.5px] leading-relaxed" style={{ color: 'var(--ink-700)' }}>
        {tip.text}
      </div>

      <div className="text-[12.5px]" style={{ color: 'var(--ink-500)' }}>
        Detectado el {formatDate(tip.firstSeenAt)} · última revisión {formatDate(tip.lastEvaluatedAt)}
      </div>

      {cfdis.length > 0 && (
        <Card>
          <div className="p-5 lg:p-6">
            <div className="text-[12px] font-extrabold uppercase tracking-wider" style={{ color: 'var(--brand-700)' }}>
              Facturas relacionadas
            </div>
            <div className="text-[18px] font-extrabold tracking-tight mt-1" style={DISPLAY}>
              {cfdis.length === 1 ? '1 factura' : `${cfdis.length} facturas`}
            </div>
            <div className="mt-4 overflow-x-auto">
              <table className="w-full text-[13px]">
                <thead>
                  <tr className="text-left text-[11.5px] uppercase tracking-wider" style={{ color: 'var(--ink-500)' }}>
                    <th className="py-2 pr-3 font-bold">{cfdis[0].emitida ? 'Receptor' : 'Emisor'}</th>
                    <th className="py-2 pr-3 font-bold">Folio</th>
                    <th className="py-2 pr-3 font-bold">Fecha</th>
                    <th className="py-2 pr-3 font-bold text-right">Total</th>
                  </tr>
                </thead>
                <tbody>
                  {cfdis.map((c) => (
                    <tr key={c.uuid} style={{ borderTop: '1px solid var(--border)' }}>
                      <td className="py-2.5 pr-3">
                        <div className="font-semibold">{c.emisor ?? c.rfc ?? '—'}</div>
                        {c.rfc && c.emisor && (
                          <div className="text-[11.5px]" style={{ color: 'var(--ink-500)' }}>
                            {c.rfc}
                          </div>
                        )}
                      </td>
                      <td className="py-2.5 pr-3 whitespace-nowrap">{[c.serie, c.folio].filter(Boolean).join('-') || '—'}</td>
                      <td className="py-2.5 pr-3 whitespace-nowrap">{formatDate(c.fecha)}</td>
                      <td className="py-2.5 pr-3 text-right whitespace-nowrap font-semibold">{MXN.format(c.total)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="mt-4">
              <Btn kind="ghost" onClick={() => go('facturas')}>
                Ver todas mis facturas <ArrowUpRight size={16} />
              </Btn>
            </div>
          </div>
        </Card>
      )}

      {cfdis.length === 0 && lineas.length > 0 && (
        <Card>
          <div className="p-5 lg:p-6">
            <div className="text-[12px] font-extrabold uppercase tracking-wider" style={{ color: 'var(--brand-700)' }}>
              Detalle
            </div>
            <ul className="mt-3 flex flex-col gap-2 text-[14px]">
              {lineas.map((l) => (
                <li key={l} className="flex items-start gap-2">
                  <CheckCircle2 size={16} color="var(--brand-500)" className="mt-0.5 flex-shrink-0" />
                  <span>{l}</span>
                </li>
              ))}
            </ul>
          </div>
        </Card>
      )}

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        {actionScreen && tip.actionLabel && (
          <Btn kind="primary" size="lg" block onClick={() => go(actionScreen)}>
            {tip.actionLabel} <ArrowUpRight size={18} />
          </Btn>
        )}
        {tip.status === 1 && (
          <Btn kind="ghost" size="lg" block onClick={onDismiss} disabled={busy}>
            <CheckCircle2 size={18} /> Ya lo hice / No aplica
          </Btn>
        )}
      </div>

      <div className="text-[12.5px] leading-relaxed" style={{ color: 'var(--ink-500)' }}>
        Este tip se armó con tus facturas y declaraciones; no sustituye la revisión de tu contador.
      </div>
    </div>
  )
}

/** Lección estática original (pestaña Aprende). */
function LessonDetail({ go }: { go: GoFn }) {
  const deducibles = ['Gasolina y diesel', 'Refacciones y mantenimiento', 'Seguro de auto', 'Verificación y tenencia']

  return (
    <div className="ui-section-enter flex flex-col gap-5">
      <button
        type="button"
        onClick={() => go('aprende')}
        className="inline-flex items-center gap-1.5 text-[13px] font-bold w-fit"
        style={{ color: 'var(--ink-500)' }}
      >
        <ChevronLeft size={16} /> Volver a lecciones
      </button>

      <div className="flex gap-2 flex-wrap">
        <Badge kind="brand">Fiscal</Badge>
        <Badge>4 min de lectura</Badge>
      </div>

      <div className="text-[32px] lg:text-[42px] font-extrabold tracking-tight leading-tight" style={DISPLAY}>
        Deduce gasolina, mantenimiento y seguro
      </div>
      <div className="text-[15px] leading-relaxed" style={{ color: 'var(--ink-700)' }}>
        Si usas tu auto para trabajar (por ejemplo en Uber, Didi, Rappi o repartos), estos gastos pueden bajar lo que
        pagas de impuestos. Te lo explicamos paso a paso.
      </div>

      <VideoSlot title="Mira esta lección en video" />

      <Card>
        <div className="p-5 lg:p-6">
          <div className="text-[12px] font-extrabold uppercase tracking-wider" style={{ color: 'var(--brand-700)' }}>
            Paso 1
          </div>
          <div className="text-[18px] font-extrabold tracking-tight mt-1" style={DISPLAY}>
            Qué cosas puedes deducir
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 mt-4">
            {deducibles.map((x) => (
              <div key={x} className="flex items-center gap-2.5">
                <CheckCircle2 size={18} color="var(--brand-500)" />
                <span className="text-[14px]">{x}</span>
              </div>
            ))}
          </div>
        </div>
      </Card>

      <Card>
        <div className="p-5 lg:p-6">
          <div className="text-[12px] font-extrabold uppercase tracking-wider" style={{ color: 'var(--brand-700)' }}>
            Paso 2
          </div>
          <div className="text-[18px] font-extrabold tracking-tight mt-1" style={DISPLAY}>
            Qué necesitas conservar
          </div>
          <div className="text-[14px] mt-3 leading-relaxed" style={{ color: 'var(--ink-700)' }}>
            Pide siempre <strong>factura a tu nombre</strong>. Si el gasto pasa de $2,000 MXN, paga con tarjeta o
            transferencia (no en efectivo, porque entonces no cuenta).
          </div>
        </div>
      </Card>

      <div
        className="rounded-3xl p-5 lg:p-6"
        style={{ background: 'var(--coral-soft)', border: '1px solid rgba(115,57,253,0.35)' }}
      >
        <div className="text-[12px] font-extrabold uppercase tracking-wider" style={{ color: 'var(--violet-ink)' }}>
          Error común
        </div>
        <div className="text-[18px] font-extrabold tracking-tight mt-1" style={DISPLAY}>
          Pagar gasolina en efectivo
        </div>
        <div className="text-[14px] mt-2 leading-relaxed" style={{ color: 'var(--violet-ink)' }}>
          Si pagas con efectivo, el SAT no te lo acepta como deducible. Usa tarjeta o monedero electrónico de
          gasolinera.
        </div>
      </div>

      <div
        className="rounded-3xl p-6 text-white"
        style={{ background: 'linear-gradient(135deg,#00D3A1 0%,#00AD87 100%)', boxShadow: 'var(--sh-brand)' }}
      >
        <div className="text-[12px] font-extrabold uppercase tracking-wider" style={{ color: 'rgba(255,255,255,0.85)' }}>
          Lo que esto significa para ti
        </div>
        <div className="text-[40px] lg:text-[48px] font-extrabold tracking-tight leading-none mt-2" style={DISPLAY}>
          $4,100
        </div>
        <div className="text-[13.5px] mt-1.5" style={{ color: 'rgba(255,255,255,0.9)' }}>
          de ahorro estimado al año, según tus ingresos actuales
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
        <Btn kind="primary" size="lg" block>
          <MessageCircle size={18} /> Tengo una duda
        </Btn>
      </div>
    </div>
  )
}
