'use client'

import { Loader2 } from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { redeemRegimeCancellation } from '@/features/regimeCancellations/actions/redeemRegimeCancellation.action'
import { useRegimeCancellationOptions } from '@/features/regimeCancellations/hooks/useRegimeCancellationQueries'
import { REDEEM_NOTE_MAX_LENGTH } from '@/features/regimeCancellations/schemas/redeem.schema'
import {
  REDEMPTION_TYPE,
  type RedeemRegimeCancellationResult,
  type RegimeCancellationItem,
} from '@/features/regimeCancellations/types'
import {
  FieldLabel,
  Notice,
  declarationPeriodLabel,
  inputStyle,
  primaryBtnStyle,
  secondaryBtn,
  secondaryBtnStyle,
} from '../cancelaciones/parts'

const MONTHS = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre']

const monthLabel = (year: number, month: number) => `${MONTHS[month - 1] ?? month} ${year}`

type Kind = 'period' | 'complement' | 'refund' | 'procedure'

const money = (n: number) => n.toLocaleString('es-MX', { style: 'currency', currency: 'MXN' })

/**
 * Formulario de canje de UNA declaración cancelada. Solo ofrece lo que el back aceptará hoy
 * (`GET {id}/options`, mismas reglas que el POST): meses elegibles por régimen —el tipo 2/4 lo decide el
 * vencimiento—, presentaciones complementables, reembolso sugerido y trámite adicional.
 */
export function RedeemForm({
  credit,
  onCancel,
  onDone,
}: {
  credit: RegimeCancellationItem
  onCancel: () => void
  onDone: (result: RedeemRegimeCancellationResult) => void
}) {
  const options = useRegimeCancellationOptions(credit.declarationId)
  const data = options.data

  const [kind, setKind] = useState<Kind>('period')
  const [regimeId, setRegimeId] = useState<number | null>(null)
  const [monthKey, setMonthKey] = useState('')
  const [targetId, setTargetId] = useState<number | null>(null)
  const [refund, setRefund] = useState('')
  const [reference, setReference] = useState('')
  const [note, setNote] = useState('')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // Preselección al llegar las opciones: el mes libre más próximo del régimen cancelado (o el primero).
  useEffect(() => {
    if (!data) return
    const preferred = data.regimes.find((r) => r.isCancelledRegime) ?? data.regimes[0]
    if (preferred) {
      setKind('period')
      setRegimeId(preferred.taxRegimeId)
      const first = preferred.months[0]
      setMonthKey(first ? `${first.fiscalYear}-${first.month}` : '')
    } else {
      setKind(data.complementTargets.length > 0 ? 'complement' : 'refund')
    }
    setTargetId(data.complementTargets[0]?.declarationId ?? null)
    setRefund(data.suggestedRefundAmount > 0 ? String(data.suggestedRefundAmount) : '')
  }, [data])

  const regime = useMemo(() => data?.regimes.find((r) => r.taxRegimeId === regimeId) ?? null, [data, regimeId])
  const month = useMemo(
    () => regime?.months.find((m) => `${m.fiscalYear}-${m.month}` === monthKey) ?? null,
    [regime, monthKey],
  )

  const canPeriod = (data?.regimes.length ?? 0) > 0
  const canComplement = (data?.complementTargets.length ?? 0) > 0

  const submit = async () => {
    if (!data) return
    setSaving(true)
    setError(null)
    const base = { declarationId: credit.declarationId, note: note.trim() || null }
    const input =
      kind === 'period'
        ? {
            ...base,
            redemptionTypeId: month?.redemptionTypeId ?? REDEMPTION_TYPE.OTHER_REGIME,
            taxRegimeId: regimeId,
            fiscalYear: month?.fiscalYear ?? null,
            month: month?.month ?? null,
          }
        : kind === 'complement'
          ? { ...base, redemptionTypeId: REDEMPTION_TYPE.COMPLEMENTARY, targetDeclarationId: targetId }
          : kind === 'refund'
            ? {
                ...base,
                redemptionTypeId: REDEMPTION_TYPE.REFUND,
                refundAmount: Number(refund.replace(',', '.')) || null,
                externalReference: reference,
              }
            : { ...base, redemptionTypeId: REDEMPTION_TYPE.EXTRA_PROCEDURE, externalReference: reference }

    const res = await redeemRegimeCancellation(input)
    setSaving(false)
    if (res.success) onDone(res.value)
    else setError(res.error.message)
  }

  if (options.isPending) {
    return (
      <div className="px-4 py-6 flex items-center justify-center gap-2 text-[13px]" style={{ color: 'var(--ink-500)' }}>
        <Loader2 size={16} className="animate-spin" /> Calculando opciones…
      </div>
    )
  }
  if (options.isError || !data) {
    return (
      <div className="flex flex-col gap-3 p-4">
        <Notice kind="danger">{options.error?.message ?? 'No pudimos calcular las opciones de canje.'}</Notice>
        <div className="flex justify-end">
          <button type="button" onClick={onCancel} className={secondaryBtn} style={secondaryBtnStyle}>
            Cerrar
          </button>
        </div>
      </div>
    )
  }

  const choices: { id: Kind; title: string; help: string; disabled?: boolean }[] = [
    {
      id: 'period',
      title: 'Entregar otro mes',
      help: canPeriod
        ? 'Se le entrega la declaración de un mes libre. El crédito pasa a ese mes dentro del mismo paquete.'
        : 'No hay meses libres con régimen vigente para entregar.',
      disabled: !canPeriod,
    },
    {
      id: 'complement',
      title: 'Complementaria',
      help: canComplement
        ? 'Abre una complementaria de una presentación vigente ya presentada.'
        : 'No tiene presentaciones vigentes que se puedan complementar.',
      disabled: !canComplement,
    },
    { id: 'refund', title: 'Reembolso', help: 'Solo se registra; el refund se hace en Stripe por fuera.' },
    { id: 'procedure', title: 'Trámite adicional', help: 'Se entrega un trámite fuera del sistema; solo se registra.' },
  ]

  return (
    <div className="flex flex-col gap-4 p-4" style={{ background: 'var(--ink-50)', borderTop: '1px solid var(--border)' }}>
      <div className="text-[13px] font-extrabold" style={{ color: 'var(--ink-900)' }}>
        Canjear {declarationPeriodLabel(credit.fiscalYear, credit.periodValueId)}
        {credit.taxRegimeSatCode ? ` · régimen ${credit.taxRegimeSatCode}` : ''}
      </div>

      {data.cancelledBeforeRegimeStart && (
        <Notice kind="info">
          Esta declaración es <b>anterior al alta del régimen</b> (la compra sembró un mes que el cliente no debía).
          Lo natural es entregarle el siguiente mes libre del mismo régimen.
        </Notice>
      )}

      <div className="grid gap-2 sm:grid-cols-2">
        {choices.map((c) => (
          <label
            key={c.id}
            className="rounded-xl px-3.5 py-3 flex items-start gap-2.5 cursor-pointer"
            style={{
              background: 'var(--card)',
              border: `1px solid ${kind === c.id ? 'var(--primary)' : 'var(--border)'}`,
              opacity: c.disabled ? 0.55 : 1,
              cursor: c.disabled ? 'not-allowed' : 'pointer',
            }}
          >
            <input
              type="radio"
              name={`kind-${credit.declarationId}`}
              checked={kind === c.id}
              disabled={c.disabled || saving}
              onChange={() => setKind(c.id)}
              className="mt-1 accent-[var(--brand-700)]"
            />
            <span className="min-w-0">
              <span className="block text-[13px] font-bold" style={{ color: 'var(--ink-900)' }}>{c.title}</span>
              <span className="block text-[11.5px]" style={{ color: 'var(--ink-500)' }}>{c.help}</span>
            </span>
          </label>
        ))}
      </div>

      {kind === 'period' && canPeriod && (
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <FieldLabel>Régimen</FieldLabel>
            <select
              value={regimeId ?? ''}
              disabled={saving}
              onChange={(e) => {
                const id = Number(e.target.value)
                setRegimeId(id)
                const r = data.regimes.find((x) => x.taxRegimeId === id)
                const first = r?.months[0]
                setMonthKey(first ? `${first.fiscalYear}-${first.month}` : '')
              }}
              className="w-full px-3 py-2.5 rounded-lg text-[13px] outline-none focus:ring-2"
              style={inputStyle}
            >
              {data.regimes.map((r) => (
                <option key={r.taxRegimeId} value={r.taxRegimeId}>
                  {r.satCode ? `${r.satCode} · ` : ''}{r.name ?? 'Régimen'}{r.isCancelledRegime ? ' (el de la cancelada)' : ''}
                </option>
              ))}
            </select>
          </div>
          <div>
            <FieldLabel>Mes que se entrega</FieldLabel>
            <select
              value={monthKey}
              disabled={saving}
              onChange={(e) => setMonthKey(e.target.value)}
              className="w-full px-3 py-2.5 rounded-lg text-[13px] outline-none focus:ring-2"
              style={inputStyle}
            >
              {(regime?.months ?? []).map((m) => (
                <option key={`${m.fiscalYear}-${m.month}`} value={`${m.fiscalYear}-${m.month}`}>
                  {monthLabel(m.fiscalYear, m.month)}{m.isOverdue ? ' · vencido (regularización)' : ''}
                </option>
              ))}
            </select>
          </div>
        </div>
      )}

      {kind === 'complement' && canComplement && (
        <div>
          <FieldLabel>Presentación que se complementa</FieldLabel>
          <select
            value={targetId ?? ''}
            disabled={saving}
            onChange={(e) => setTargetId(Number(e.target.value))}
            className="w-full px-3 py-2.5 rounded-lg text-[13px] outline-none focus:ring-2"
            style={inputStyle}
          >
            {data.complementTargets.map((t) => (
              <option key={t.declarationId} value={t.declarationId}>
                {declarationPeriodLabel(t.fiscalYear, t.periodValueId, t.complementNumber)}
                {t.taxRegimeSatCode ? ` · ${t.taxRegimeSatCode}` : ''}
              </option>
            ))}
          </select>
        </div>
      )}

      {kind === 'refund' && (
        <div className="grid gap-3 sm:grid-cols-2">
          <div>
            <FieldLabel hint={`(paquete ${money(data.packageAmount)} / ${data.packageCredits} créditos)`}>
              Monto del reembolso
            </FieldLabel>
            <input
              type="text"
              inputMode="decimal"
              value={refund}
              disabled={saving}
              onChange={(e) => setRefund(e.target.value)}
              className="w-full px-3 py-2.5 rounded-lg text-[13px] outline-none focus:ring-2"
              style={inputStyle}
            />
          </div>
          <div>
            <FieldLabel hint="(id del refund en Stripe)">Referencia</FieldLabel>
            <input
              type="text"
              value={reference}
              disabled={saving}
              onChange={(e) => setReference(e.target.value)}
              className="w-full px-3 py-2.5 rounded-lg text-[13px] outline-none focus:ring-2"
              style={inputStyle}
            />
          </div>
        </div>
      )}

      {kind === 'procedure' && (
        <div>
          <FieldLabel hint="(o descríbelo en la nota)">Trámite entregado</FieldLabel>
          <input
            type="text"
            value={reference}
            disabled={saving}
            onChange={(e) => setReference(e.target.value)}
            placeholder="Ej. Opinión de cumplimiento"
            className="w-full px-3 py-2.5 rounded-lg text-[13px] outline-none focus:ring-2"
            style={inputStyle}
          />
        </div>
      )}

      <div>
        <FieldLabel hint="(opcional)">Nota para la bitácora</FieldLabel>
        <textarea
          value={note}
          rows={2}
          disabled={saving}
          onChange={(e) => setNote(e.target.value.slice(0, REDEEM_NOTE_MAX_LENGTH))}
          placeholder="Ticket, acuerdo con el cliente…"
          className="w-full px-3 py-2.5 rounded-lg text-[13px] outline-none focus:ring-2 resize-y"
          style={inputStyle}
        />
      </div>

      <Notice kind="info">
        El canje es <b>una sola vez</b> por declaración y queda en bitácora.
      </Notice>

      {error && <Notice kind="danger">{error}</Notice>}

      <div className="flex justify-end gap-2">
        <button type="button" onClick={onCancel} disabled={saving} className={secondaryBtn} style={secondaryBtnStyle}>
          Volver
        </button>
        <button
          type="button"
          onClick={() => void submit()}
          disabled={saving || (kind === 'period' && !month) || (kind === 'complement' && targetId == null)}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-[13px] font-bold disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer transition hover:opacity-90"
          style={primaryBtnStyle}
        >
          {saving && <Loader2 size={15} className="animate-spin" />}
          Confirmar canje
        </button>
      </div>
    </div>
  )
}
