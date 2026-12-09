'use client'

import { ChevronDown, ChevronUp, Loader2, RefreshCw } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { evaluateTaxpayerTips, getTaxpayerTips } from '@/features/tips/actions/tips.action'
import {
  TIP_CATEGORY_LABEL,
  TIP_KIND_LABEL,
  TIP_STATUS_LABEL,
  type TaxpayerTip,
  type TipEvaluationResult,
} from '@/features/tips/types'
import { MONO } from '../constants'
import { MXN, formatDate, severityBadgeKind, severityLabel } from '../tips/tip-ui'
import { Badge, type BadgeKind, Btn, Card, ErrorState } from '../ui'

interface Props {
  taxpayerId: number
}

function statusBadge(status: TaxpayerTip['status']): BadgeKind {
  if (status === 1) return 'brand'
  if (status === 2) return 'sky'
  return 'default'
}

/**
 * Pestaña "Tips fiscales" del expediente del cliente (spec-tips-fiscales §6, Clientes.VerTipsFiscales):
 * lo mismo que ve el cliente, incluidos resueltos y descartados con fecha, y el botón Recalcular.
 */
export function TabTipsFiscales({ taxpayerId }: Props) {
  const [tips, setTips] = useState<TaxpayerTip[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [recalculating, setRecalculating] = useState(false)
  const [lastRun, setLastRun] = useState<TipEvaluationResult | null>(null)
  const [open, setOpen] = useState<number | null>(null)
  const [onlyVigentes, setOnlyVigentes] = useState(true)

  const load = useCallback(async () => {
    setLoading(true)
    const res = await getTaxpayerTips(taxpayerId)
    if (res.success) {
      setTips(res.value)
      setError(null)
    } else {
      setError(res.error.message)
    }
    setLoading(false)
  }, [taxpayerId])

  useEffect(() => {
    void load()
  }, [load])

  const recalc = async () => {
    setRecalculating(true)
    const res = await evaluateTaxpayerTips(taxpayerId)
    if (res.success) {
      setTips(res.value.tips)
      setLastRun(res.value.evaluation)
      setError(null)
    } else {
      setError(res.error.message)
    }
    setRecalculating(false)
  }

  const shown = onlyVigentes ? tips.filter((t) => t.status === 1) : tips
  const vigentes = tips.filter((t) => t.status === 1).length

  return (
    <Card>
      <div
        className="px-5 py-4 flex items-center justify-between flex-wrap gap-3 border-b"
        style={{ borderColor: 'var(--border)' }}
      >
        <div>
          <div className="text-[15px] font-extrabold" style={{ color: 'var(--ink-900)' }}>
            {loading ? 'Cargando…' : `${vigentes} ${vigentes === 1 ? 'tip vigente' : 'tips vigentes'}`}
          </div>
          <div className="text-[12.5px]" style={{ color: 'var(--ink-500)' }}>
            Lo que el cliente ve en "Tips fiscales". Se recalculan al clasificar cada mes y en el cron diario.
          </div>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <label className="flex items-center gap-1.5 text-[12.5px] font-bold" style={{ color: 'var(--ink-700)' }}>
            <input type="checkbox" checked={onlyVigentes} onChange={(e) => setOnlyVigentes(e.target.checked)} />
            Solo vigentes
          </label>
          <Btn kind="ghost" size="sm" onClick={recalc} disabled={recalculating || loading}>
            {recalculating ? <Loader2 size={14} className="animate-spin" /> : <RefreshCw size={14} />} Recalcular
          </Btn>
        </div>
      </div>

      {lastRun && (
        <div className="px-5 py-3 text-[12.5px] border-b" style={{ borderColor: 'var(--border)', color: 'var(--ink-700)', background: 'var(--ink-50)' }}>
          Regímenes {lastRun.regimes.join(', ') || '—'} · ventana {lastRun.windowMonths.length} {lastRun.windowMonths.length === 1 ? 'mes' : 'meses'}
          {lastRun.windowMonths.length > 0 ? ` (${lastRun.windowMonths[lastRun.windowMonths.length - 1]} a ${lastRun.windowMonths[0]})` : ''} ·
          evaluados {lastRun.evaluated} · omitidos {lastRun.skipped} · nuevos {lastRun.nuevos} · resueltos {lastRun.resueltos}
          {lastRun.notified ? ' · notificado' : ''}
        </div>
      )}

      {error ? (
        <ErrorState message={error} />
      ) : loading ? (
        <div className="px-5 py-10 flex items-center justify-center gap-2" style={{ color: 'var(--ink-500)' }}>
          <Loader2 size={18} className="animate-spin" /> Cargando tips…
        </div>
      ) : shown.length === 0 ? (
        <div className="text-center py-10" style={{ color: 'var(--ink-500)' }}>
          {tips.length === 0 ? 'Este contribuyente no tiene tips todavía. Prueba Recalcular.' : 'Sin tips vigentes.'}
        </div>
      ) : (
        <div className="overflow-auto">
          <table className="w-full text-sm">
            <thead>
              <tr style={{ borderBottom: '1px solid var(--border)' }}>
                {['Estatus', 'Severidad', 'Tip', 'Periodo', 'Detectado', 'Última revisión', ''].map((h) => (
                  <th key={h} className="px-5 py-3 text-left font-extrabold whitespace-nowrap" style={{ color: 'var(--ink-700)' }}>
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {shown.map((t) => {
                const cfdis = t.payload?.cfdis ?? []
                const isOpen = open === t.id
                return (
                  <TipRows
                    key={t.id}
                    tip={t}
                    cfdis={cfdis}
                    isOpen={isOpen}
                    onToggle={() => setOpen(isOpen ? null : t.id)}
                  />
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </Card>
  )
}

function TipRows({
  tip: t,
  cfdis,
  isOpen,
  onToggle,
}: {
  tip: TaxpayerTip
  cfdis: NonNullable<TaxpayerTip['payload']>['cfdis'] & {}
  isOpen: boolean
  onToggle: () => void
}) {
  const lineas = t.payload?.lineas ?? []
  return (
    <>
      <tr style={{ borderBottom: isOpen ? 'none' : '1px solid var(--border)' }}>
        <td className="px-5 py-3 whitespace-nowrap">
          <Badge kind={statusBadge(t.status)}>{TIP_STATUS_LABEL[t.status]}</Badge>
          {t.dismissedAt && (
            <div className="text-[11px] mt-1" style={{ color: 'var(--ink-500)' }}>
              {formatDate(t.dismissedAt)}
            </div>
          )}
        </td>
        <td className="px-5 py-3 whitespace-nowrap">
          <Badge kind={severityBadgeKind(t.severity)}>{severityLabel(t.severity)}</Badge>
        </td>
        <td className="px-5 py-3 min-w-[320px] max-w-[520px]">
          <div className="font-bold text-[13.5px]" style={{ color: 'var(--ink-900)' }}>
            {t.title}
          </div>
          <div className="text-[12.5px] leading-snug mt-0.5" style={{ color: 'var(--ink-700)' }}>
            {t.text}
          </div>
          <div className="text-[11px] mt-1" style={{ color: 'var(--ink-500)' }}>
            <code style={{ ...MONO, fontSize: '11px' }}>{t.code}</code> · {TIP_KIND_LABEL[t.kind]} · {TIP_CATEGORY_LABEL[t.category]}
          </div>
        </td>
        <td className="px-5 py-3 whitespace-nowrap">
          <code style={{ ...MONO, fontSize: '12px' }}>{t.periodKey === '0000-00' ? 'fijo' : t.periodKey}</code>
        </td>
        <td className="px-5 py-3 whitespace-nowrap text-[12.5px]" style={{ color: 'var(--ink-700)' }}>
          {formatDate(t.firstSeenAt)}
        </td>
        <td className="px-5 py-3 whitespace-nowrap text-[12.5px]" style={{ color: 'var(--ink-700)' }}>
          {formatDate(t.lastEvaluatedAt)}
        </td>
        <td className="px-5 py-3 whitespace-nowrap">
          {(cfdis.length > 0 || lineas.length > 0) && (
            <button type="button" onClick={onToggle} className="text-[12px] font-bold flex items-center gap-1" style={{ color: 'var(--brand-700)' }}>
              {cfdis.length > 0 ? `${cfdis.length} CFDI` : 'Detalle'} {isOpen ? <ChevronUp size={13} /> : <ChevronDown size={13} />}
            </button>
          )}
        </td>
      </tr>
      {isOpen && (
        <tr style={{ borderBottom: '1px solid var(--border)' }}>
          <td colSpan={7} className="px-5 pb-4">
            {cfdis.length > 0 ? (
              <table className="w-full text-[12.5px]" style={{ background: 'var(--ink-50)', borderRadius: 12 }}>
                <thead>
                  <tr>
                    {[cfdis[0].emitida ? 'Receptor' : 'Emisor', 'RFC', 'Folio', 'Fecha', 'Forma', 'Método', 'Uso', 'Total'].map((h) => (
                      <th key={h} className="px-3 py-2 text-left font-bold" style={{ color: 'var(--ink-500)' }}>
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {cfdis.map((c) => (
                    <tr key={c.uuid}>
                      <td className="px-3 py-1.5">{c.emisor ?? '—'}</td>
                      <td className="px-3 py-1.5">
                        <code style={{ ...MONO, fontSize: '11.5px' }}>{c.rfc ?? '—'}</code>
                      </td>
                      <td className="px-3 py-1.5 whitespace-nowrap">{[c.serie, c.folio].filter(Boolean).join('-') || '—'}</td>
                      <td className="px-3 py-1.5 whitespace-nowrap">{c.fecha}</td>
                      <td className="px-3 py-1.5">{c.formaPago ?? '—'}</td>
                      <td className="px-3 py-1.5">{c.metodoPago ?? '—'}</td>
                      <td className="px-3 py-1.5">{c.usoCfdi ?? '—'}</td>
                      <td className="px-3 py-1.5 text-right whitespace-nowrap font-semibold">{MXN.format(c.total)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <ul className="text-[12.5px] flex flex-col gap-1 px-3 py-2" style={{ background: 'var(--ink-50)', borderRadius: 12 }}>
                {lineas.map((l) => (
                  <li key={l}>{l}</li>
                ))}
              </ul>
            )}
          </td>
        </tr>
      )}
    </>
  )
}
