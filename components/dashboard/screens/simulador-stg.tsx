'use client'

import { AlertTriangle, CheckCircle2, FlaskConical, Loader2, Play, RefreshCw, Search, Undo2 } from 'lucide-react'
import { type ReactNode, useCallback, useEffect, useState } from 'react'
import {
  getSimulatedTaxpayer,
  getStagingSimulatorStatus,
  releaseOnHold,
  revertSimulation,
  simulatePayment,
  simulatePresentation,
  simulateUnpaid,
  watcherDryRun,
} from '@/features/staging-simulator/stagingSimulator.actions'
import type {
  SequenceReleaseSummary,
  SequenceWatcherSummary,
  SimulatePresentationInput,
  SimulatedDeclaration,
  SimulatedTaxpayer,
  StagingSimulatorStatus,
} from '@/features/staging-simulator/types'
import { selectStyle } from '../operaciones/select-style'
import { useHasPermission } from '../permissions'
import { Badge, type BadgeKind, Card, ErrorState, HelpBox, NoAccessState } from '../ui'

export const STAGING_SIMULATOR_CLAIM = 'Developer.UseStagingSimulator'

const MONTHS = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic']

/** Qué le falta a una declaración para avanzar en la secuencia, en una línea (el gate habla en códigos). */
const REASON_LABEL: Record<string, string> = {
  NoChoice: 'Falta la elección del contribuyente (esperar / de golpe)',
  WaitingPreviousPresentation: 'Espera que se presente el mes anterior',
  WaitingComplement: 'Espera la complementaria del mes anterior',
  WaitingAcknowledgmentRead: 'Espera la lectura del acuse del mes anterior',
  AcknowledgmentUnreadable: 'Acuse del mes anterior ilegible (revisión del staff)',
  WaitingFullAcknowledgment: 'Acuse del mes anterior es el de recibo (sin cifras del ISR): espera el acuse completo',
  WaitingPayment: 'Espera el pago del mes anterior',
  WaitingPaymentEvidence: 'Espera el comprobante de pago del mes anterior (≤2024)',
  PaymentOverdue: 'Línea de captura vencida sin pago: compra la complementaria',
}

const PRESENTED = new Set([3, 5, 7, 8])
const ON_HOLD = 20

const ghostBtn = { background: 'var(--card)', border: '1px solid var(--border-strong)', color: 'var(--ink-700)' }
const primaryBtn = { background: 'var(--primary)', color: 'var(--primary-foreground)' }
const btnClass = 'inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-[12px] font-bold disabled:opacity-50'
const inputClass = 'px-3 py-2 rounded-lg text-[12.5px] font-semibold'

function statusKind(id: number): BadgeKind {
  if (id === ON_HOLD) return 'amber'
  if (PRESENTED.has(id)) return 'brand'
  if (id === 15) return 'sky'
  return 'default'
}

const PAYMENT_LABEL: Record<number, { label: string; kind: BadgeKind }> = {
  0: { label: 'Sin verificar', kind: 'default' },
  1: { label: 'Pagada', kind: 'brand' },
  2: { label: 'No pagada', kind: 'danger' },
}

type Feedback = { kind: 'ok' | 'error'; text: string } | null

/**
 * Simulador de STG. Fabrica en la base lo que normalmente sale del SAT (acuse leído, línea de captura, pago) para probar
 * el modo secuencial 612 y los adeudos sin presentar nada ante el SAT. Solo existe en STG: en Producción el backend
 * responde 404 y el claim ni se asigna.
 */
export function SimuladorStgScreen() {
  // El menú ya la oculta sin el claim, pero la URL directa (`?s=simulador-stg`) no.
  const canView = useHasPermission(STAGING_SIMULATOR_CLAIM)

  const [status, setStatus] = useState<StagingSimulatorStatus | null>(null)
  const [statusError, setStatusError] = useState<string | null>(null)

  const [rfcInput, setRfcInput] = useState('')
  const [yearInput, setYearInput] = useState('')
  const [taxpayer, setTaxpayer] = useState<SimulatedTaxpayer | null>(null)
  const [searching, setSearching] = useState(false)
  const [searchError, setSearchError] = useState<string | null>(null)

  const [busyId, setBusyId] = useState<number | null>(null)
  const [feedback, setFeedback] = useState<Feedback>(null)
  const [formFor, setFormFor] = useState<number | null>(null)

  const [releaseSummary, setReleaseSummary] = useState<SequenceReleaseSummary | null>(null)
  const [watcherSummary, setWatcherSummary] = useState<SequenceWatcherSummary | null>(null)
  const [globalBusy, setGlobalBusy] = useState(false)

  useEffect(() => {
    if (!canView) return
    let cancelled = false
    void (async () => {
      const res = await getStagingSimulatorStatus()
      if (cancelled) return
      if (res.success) setStatus(res.value)
      else setStatusError(res.error.message)
    })()
    return () => {
      cancelled = true
    }
  }, [canView])

  const search = useCallback(async (rfc: string, year: string) => {
    setSearching(true)
    setSearchError(null)
    const parsedYear = year.trim() ? Number.parseInt(year, 10) : undefined
    const res = await getSimulatedTaxpayer(rfc, Number.isFinite(parsedYear) ? parsedYear : undefined)
    if (res.success) setTaxpayer(res.value)
    else {
      setTaxpayer(null)
      setSearchError(res.error.message)
    }
    setSearching(false)
  }, [])

  const refresh = () => (taxpayer ? search(taxpayer.rfc, yearInput) : Promise.resolve())

  const act = async (decl: SimulatedDeclaration, run: () => ReturnType<typeof simulatePayment>) => {
    setBusyId(decl.id)
    setFeedback(null)
    const res = await run()
    if (res.success) {
      setFeedback({ kind: 'ok', text: `${MONTHS[decl.month - 1]} ${decl.fiscalYear}: ${res.value.message}` })
      setFormFor(null)
    } else {
      setFeedback({ kind: 'error', text: `${MONTHS[decl.month - 1]} ${decl.fiscalYear}: ${res.error.message}` })
    }
    setBusyId(null)
    await refresh()
  }

  const runRelease = async (dryRun: boolean, onlyThisTaxpayer: boolean) => {
    setGlobalBusy(true)
    setFeedback(null)
    const res = await releaseOnHold(onlyThisTaxpayer && taxpayer ? taxpayer.taxpayerId : null, dryRun)
    if (res.success) setReleaseSummary(res.value)
    else setFeedback({ kind: 'error', text: res.error.message })
    setGlobalBusy(false)
    if (!dryRun) await refresh()
  }

  const runWatcher = async () => {
    setGlobalBusy(true)
    setFeedback(null)
    const res = await watcherDryRun()
    if (res.success) setWatcherSummary(res.value)
    else setFeedback({ kind: 'error', text: res.error.message })
    setGlobalBusy(false)
  }

  if (!canView) {
    return (
      <Card>
        <NoAccessState />
      </Card>
    )
  }

  if (statusError) {
    return (
      <Card>
        <ErrorState message={statusError} />
      </Card>
    )
  }

  const off = status !== null && !status.enabled

  return (
    <div className="flex flex-col gap-5 max-w-full">
      <HelpBox>
        Fabrica en la base lo que normalmente sale del SAT —presentación, acuse leído, línea de captura, pago— para probar
        el modo secuencial 612 y los adeudos <strong>sin presentar nada ante el SAT</strong>. Lo fabricado queda marcado
        (folio <code>SIM-…</code>, PDFs de un dominio que no existe) y se puede revertir. No se salta la secuencia: una
        declaración en espera (20) no se puede presentar hasta que el gate la libere.
      </HelpBox>

      <EnvironmentCard status={status} />

      {off ? (
        <Card>
          <div className="px-5 py-8 text-center text-[13.5px]" style={{ color: 'var(--ink-700)' }}>
            <FlaskConical size={20} className="mx-auto mb-2" style={{ color: 'var(--violet-ink)' }} />
            El simulador está apagado en este ambiente.
            {status?.disabledReason ? ` Motivo: ${status.disabledReason}.` : ' Falta StagingSimulator__Enabled=true.'}
          </div>
        </Card>
      ) : (
        <>
          <Card>
            <div className="p-4 flex items-end gap-2 flex-wrap">
              <label className="flex flex-col gap-1">
                <span className="text-[11px] font-bold" style={{ color: 'var(--ink-500)' }}>RFC del contribuyente</span>
                <div className="relative">
                  <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2" style={{ color: 'var(--ink-500)' }} />
                  <input
                    value={rfcInput}
                    onChange={(e) => setRfcInput(e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && rfcInput.trim() && void search(rfcInput, yearInput)}
                    placeholder="RFC completo"
                    className="pl-8 pr-3 py-2 rounded-lg text-[12.5px] font-semibold uppercase w-52"
                    style={selectStyle}
                  />
                </div>
              </label>
              <label className="flex flex-col gap-1">
                <span className="text-[11px] font-bold" style={{ color: 'var(--ink-500)' }}>Ejercicio (opcional)</span>
                <input
                  value={yearInput}
                  onChange={(e) => setYearInput(e.target.value.replace(/\D/g, '').slice(0, 4))}
                  onKeyDown={(e) => e.key === 'Enter' && rfcInput.trim() && void search(rfcInput, yearInput)}
                  placeholder="2025"
                  inputMode="numeric"
                  className={`${inputClass} w-28`}
                  style={selectStyle}
                />
              </label>
              <button
                type="button"
                onClick={() => void search(rfcInput, yearInput)}
                disabled={searching || rfcInput.trim().length < 12}
                className={btnClass}
                style={primaryBtn}
              >
                {searching ? <Loader2 size={14} className="animate-spin" /> : <Search size={14} />} Buscar
              </button>
              {taxpayer && (
                <button type="button" onClick={() => void refresh()} disabled={searching} className={btnClass} style={ghostBtn}>
                  <RefreshCw size={14} className={searching ? 'animate-spin' : ''} /> Refrescar
                </button>
              )}
              {searchError && (
                <span className="w-full text-[12px] font-semibold" style={{ color: 'var(--danger)' }}>{searchError}</span>
              )}
            </div>
          </Card>

          {feedback && (
            <div
              className="rounded-2xl px-4 py-3 text-[13px] font-semibold flex items-start gap-2"
              style={{
                background: feedback.kind === 'ok' ? 'var(--brand-100)' : 'var(--amber-soft)',
                color: feedback.kind === 'ok' ? 'var(--brand-900)' : 'var(--violet-ink)',
              }}
              role={feedback.kind === 'error' ? 'alert' : 'status'}
            >
              {feedback.kind === 'ok' ? <CheckCircle2 size={16} className="mt-0.5" /> : <AlertTriangle size={16} className="mt-0.5" />}
              {feedback.text}
            </div>
          )}

          {taxpayer && (
            <Card>
              <div className="px-5 py-4 flex items-center gap-3 flex-wrap" style={{ borderBottom: '1px solid var(--border)' }}>
                <span className="text-[14px] font-extrabold" style={{ color: 'var(--ink-900)' }}>
                  {taxpayer.rfc}
                  {taxpayer.legalName ? ` · ${taxpayer.legalName}` : ''}
                </span>
                <span className="text-[12px] font-semibold" style={{ color: 'var(--ink-500)' }}>
                  {taxpayer.declarations.length} declaración(es) mensual(es)
                </span>
                <div className="ml-auto flex gap-2 flex-wrap">
                  <button type="button" onClick={() => void runRelease(true, true)} disabled={globalBusy} className={btnClass} style={ghostBtn}>
                    Liberar cadena (simulación)
                  </button>
                  <button type="button" onClick={() => void runRelease(false, true)} disabled={globalBusy} className={btnClass} style={primaryBtn}>
                    {globalBusy ? <Loader2 size={14} className="animate-spin" /> : <Play size={14} />} Liberar cadena ahora
                  </button>
                </div>
              </div>
              {taxpayer.declarations.length === 0 ? (
                <div className="px-5 py-8 text-center text-[13px]" style={{ color: 'var(--ink-500)' }}>
                  Este contribuyente no tiene declaraciones mensuales con régimen{yearInput ? ` en ${yearInput}` : ''}.
                </div>
              ) : (
                <DeclarationsTable
                  items={taxpayer.declarations}
                  busyId={busyId}
                  formFor={formFor}
                  setFormFor={setFormFor}
                  act={act}
                />
              )}
            </Card>
          )}

          <Card>
            <div className="px-5 py-4 flex flex-col gap-3">
              <div className="text-[13px] font-extrabold" style={{ color: 'var(--ink-900)' }}>Crons de la secuencia, a demanda</div>
              <div className="flex gap-2 flex-wrap">
                <button type="button" onClick={() => void runRelease(true, false)} disabled={globalBusy} className={btnClass} style={ghostBtn}>
                  Barrido 20 → 15 (simulación, todos)
                </button>
                <button type="button" onClick={() => void runRelease(false, false)} disabled={globalBusy} className={btnClass} style={ghostBtn}>
                  Barrido 20 → 15 (real, todos)
                </button>
                <button type="button" onClick={() => void runWatcher()} disabled={globalBusy} className={btnClass} style={ghostBtn}>
                  Vigilante (solo simulación)
                </button>
                {globalBusy && <Loader2 size={16} className="animate-spin self-center" style={{ color: 'var(--ink-500)' }} />}
              </div>
              <p className="text-[11.5px]" style={{ color: 'var(--ink-500)' }}>
                El vigilante real encola scrapes contra el scraper del ambiente; aquí solo se puede correr en simulación (dice qué
                encolaría, sin encolar nada).
              </p>
              {releaseSummary && <ReleaseSummary summary={releaseSummary} />}
              {watcherSummary && <WatcherSummary summary={watcherSummary} />}
            </div>
          </Card>
        </>
      )}
    </div>
  )
}

function EnvironmentCard({ status }: { status: StagingSimulatorStatus | null }) {
  if (!status) {
    return (
      <Card>
        <div className="px-5 py-6 flex items-center gap-2 text-[13px]" style={{ color: 'var(--ink-500)' }}>
          <Loader2 size={16} className="animate-spin" /> Consultando el ambiente…
        </div>
      </Card>
    )
  }

  const stripe =
    status.stripeMode === 'test'
      ? { kind: 'brand' as const, text: 'Stripe: modo prueba (4242 4242 4242 4242 funciona)' }
      : status.stripeMode === 'live'
        ? { kind: 'danger' as const, text: 'Stripe: MODO REAL — no uses tarjetas reales aquí' }
        : { kind: 'amber' as const, text: 'Stripe: modo desconocido' }

  return (
    <Card>
      <div className="px-5 py-4 flex flex-col gap-3">
        <div className="flex items-center gap-2 flex-wrap">
          <Badge kind={status.enabled ? 'brand' : 'danger'}>{status.enabled ? 'Simulador encendido' : 'Simulador apagado'}</Badge>
          <Badge kind="sky">Ambiente: {status.environmentName}</Badge>
          {status.database && <Badge>Base: {status.database}</Badge>}
          <Badge kind={stripe.kind}>{stripe.text}</Badge>
          <Badge kind={status.emailRedirected ? 'brand' : 'danger'}>
            {status.emailRedirected ? 'Correos redirigidos a la lista de prueba' : 'Correos SIN redirigir'}
          </Badge>
          <Badge kind={status.syntheticRfcEnabled ? 'sky' : 'default'}>
            RFC sintético {status.syntheticRfcEnabled ? 'activo' : 'apagado'}
          </Badge>
        </div>
        <div className="flex items-center gap-2 flex-wrap">
          <Badge kind={status.sequenceEnabled ? 'brand' : 'default'}>Secuencia 612: {status.sequenceEnabled ? 'nacimientos activos' : 'apagada'}</Badge>
          <Badge kind={status.sequenceReleaseEnabled ? 'brand' : 'default'}>Barrido: {status.sequenceReleaseEnabled ? 'activo' : 'apagado'}</Badge>
          <Badge kind={status.sequenceWatcherEnabled ? 'amber' : 'default'}>Vigilante: {status.sequenceWatcherEnabled ? 'activo' : 'apagado'}</Badge>
          {status.scraperHost && (
            <Badge kind={status.scraperLooksLikeProduction ? 'danger' : 'default'}>Scraper: {status.scraperHost}</Badge>
          )}
        </div>
        {status.scraperLooksLikeProduction && (
          <div className="text-[12px] font-semibold flex items-start gap-2" style={{ color: 'var(--danger)' }}>
            <AlertTriangle size={14} className="mt-0.5 flex-shrink-0" />
            El scraper de este ambiente apunta a producción: cualquier tarea encolada (vigilante real, descargas, verificación de pago)
            le pegaría al SAT. Las acciones del simulador no encolan nada; el contribuyente con presentaciones simuladas queda fuera de
            la verificación de pago.
          </div>
        )}
      </div>
    </Card>
  )
}

function DeclarationsTable({
  items,
  busyId,
  formFor,
  setFormFor,
  act,
}: {
  items: SimulatedDeclaration[]
  busyId: number | null
  formFor: number | null
  setFormFor: (id: number | null) => void
  act: (decl: SimulatedDeclaration, run: () => ReturnType<typeof simulatePayment>) => Promise<void>
}) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-[12.5px]">
        <thead>
          <tr style={{ color: 'var(--ink-500)' }} className="text-left">
            {['Periodo', 'Estatus', 'Pago', 'Acuse', 'Línea vence', 'Secuencia', 'Acciones'].map((h) => (
              <th key={h} className="px-4 py-2 text-[11px] font-bold whitespace-nowrap">{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {items.map((d) => (
            <DeclarationRow key={d.id} d={d} busy={busyId === d.id} formOpen={formFor === d.id} setFormFor={setFormFor} act={act} />
          ))}
        </tbody>
      </table>
    </div>
  )
}

function DeclarationRow({
  d,
  busy,
  formOpen,
  setFormFor,
  act,
}: {
  d: SimulatedDeclaration
  busy: boolean
  formOpen: boolean
  setFormFor: (id: number | null) => void
  act: (decl: SimulatedDeclaration, run: () => ReturnType<typeof simulatePayment>) => Promise<void>
}) {
  const presented = PRESENTED.has(d.statusId)
  const onHold = d.statusId === ON_HOLD
  const payment = PAYMENT_LABEL[d.paymentStatus] ?? PAYMENT_LABEL[0]
  const [expireLine, setExpireLine] = useState(false)

  const sequenceText = d.hold?.message ?? (d.gate ? (d.gate.canAdvance ? 'Puede avanzar' : (REASON_LABEL[d.gate.reason ?? ''] ?? d.gate.reason)) : '—')

  return (
    <>
      <tr style={{ borderTop: '1px solid var(--border)', opacity: d.isCurrent ? 1 : 0.6 }}>
        <td className="px-4 py-2 whitespace-nowrap font-bold" style={{ color: 'var(--ink-900)' }}>
          {MONTHS[d.month - 1]} {d.fiscalYear}
          {d.complementNumber > 0 && <span className="ml-1 text-[11px]" style={{ color: 'var(--ink-500)' }}>compl. {d.complementNumber}</span>}
          <div className="text-[10.5px] font-semibold" style={{ color: 'var(--ink-500)' }}>#{d.id}{d.operationNumber ? ` · ${d.operationNumber}` : ''}</div>
        </td>
        <td className="px-4 py-2 whitespace-nowrap">
          <Badge kind={statusKind(d.statusId)}>{d.statusLabel}</Badge>
          {d.simulated && <span className="ml-1"><Badge kind="sky">simulada</Badge></span>}
        </td>
        <td className="px-4 py-2 whitespace-nowrap">{presented ? <Badge kind={payment.kind}>{payment.label}</Badge> : '—'}</td>
        <td className="px-4 py-2 whitespace-nowrap">
          {!presented ? (
            '—'
          ) : d.acknowledgmentRead ? (
            <Badge kind="brand">leído{d.hadBalanceDue ? ' · con saldo' : ' · sin saldo'}{d.acknowledgmentHasIsrFigures ? '' : ' · recibo corto'}</Badge>
          ) : d.acknowledgmentFailed ? (
            <Badge kind="danger">ilegible</Badge>
          ) : (
            <Badge kind="amber">sin leer</Badge>
          )}
        </td>
        <td className="px-4 py-2 whitespace-nowrap">{d.paymentLineValidUntil ?? '—'}</td>
        <td className="px-4 py-2 max-w-[340px]" style={{ color: 'var(--ink-700)' }}>{sequenceText}</td>
        <td className="px-4 py-2">
          <div className="flex gap-1.5 flex-wrap items-center">
            {busy && <Loader2 size={14} className="animate-spin" style={{ color: 'var(--ink-500)' }} />}
            {!presented && !onHold && d.isCurrent && (
              <button type="button" disabled={busy} onClick={() => setFormFor(formOpen ? null : d.id)} className={btnClass} style={ghostBtn}>
                Presentar…
              </button>
            )}
            {presented && d.paymentStatus !== 1 && (
              <button type="button" disabled={busy} onClick={() => void act(d, () => simulatePayment(d.id))} className={btnClass} style={primaryBtn}>
                Pagar
              </button>
            )}
            {presented && (
              <>
                <button type="button" disabled={busy} onClick={() => void act(d, () => simulateUnpaid(d.id, expireLine))} className={btnClass} style={ghostBtn}>
                  Marcar adeudo
                </button>
                <label className="inline-flex items-center gap-1 text-[11px] font-semibold" style={{ color: 'var(--ink-500)' }}>
                  <input type="checkbox" checked={expireLine} onChange={(e) => setExpireLine(e.target.checked)} /> vencer línea
                </label>
              </>
            )}
            {d.simulated && (
              <>
                <button type="button" disabled={busy} onClick={() => void act(d, () => revertSimulation(d.id, 15))} className={btnClass} style={ghostBtn} title="Regresa a En proceso (15)">
                  <Undo2 size={13} /> a 15
                </button>
                <button type="button" disabled={busy} onClick={() => void act(d, () => revertSimulation(d.id, 20))} className={btnClass} style={ghostBtn} title="Regresa a En espera (20)">
                  <Undo2 size={13} /> a 20
                </button>
              </>
            )}
          </div>
        </td>
      </tr>
      {formOpen && (
        <tr style={{ background: 'var(--ink-50)' }}>
          <td colSpan={7} className="px-4 py-3">
            <PresentForm d={d} busy={busy} onCancel={() => setFormFor(null)} act={act} />
          </td>
        </tr>
      )}
    </>
  )
}

function PresentForm({
  d,
  busy,
  onCancel,
  act,
}: {
  d: SimulatedDeclaration
  busy: boolean
  onCancel: () => void
  act: (decl: SimulatedDeclaration, run: () => ReturnType<typeof simulatePayment>) => Promise<void>
}) {
  const [amountDue, setAmountDue] = useState('0')
  const [amountInFavor, setAmountInFavor] = useState('0')
  const [lineDays, setLineDays] = useState('30')
  const [readable, setReadable] = useState(true)
  const [external, setExternal] = useState(false)
  const [isrFigures, setIsrFigures] = useState(true)

  const due = Number(amountDue)
  const favor = Number(amountInFavor)
  const days = Number.parseInt(lineDays, 10)
  const invalid =
    !Number.isFinite(due) || due < 0 || !Number.isFinite(favor) || favor < 0 || (due > 0 && favor > 0) || !Number.isFinite(days)

  const submit = () => {
    const input: SimulatePresentationInput = {
      amountDue: due,
      amountInFavor: favor,
      captureLineValidDays: days,
      acknowledgmentReadable: readable,
      external,
      isrFiguresIncluded: isrFigures,
    }
    void act(d, () => simulatePresentation(d.id, input))
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="text-[12px] font-extrabold" style={{ color: 'var(--ink-900)' }}>
        Presentar {MONTHS[d.month - 1]} {d.fiscalYear} (simulado)
      </div>
      <div className="flex items-end gap-3 flex-wrap">
        <Field label="Saldo a pagar">
          <input value={amountDue} onChange={(e) => setAmountDue(e.target.value)} inputMode="decimal" className={`${inputClass} w-32`} style={selectStyle} />
        </Field>
        <Field label="Saldo a favor">
          <input value={amountInFavor} onChange={(e) => setAmountInFavor(e.target.value)} inputMode="decimal" className={`${inputClass} w-32`} style={selectStyle} />
        </Field>
        <Field label="Vigencia de la línea (días)">
          <input value={lineDays} onChange={(e) => setLineDays(e.target.value)} inputMode="numeric" disabled={!(due > 0)} className={`${inputClass} w-36`} style={selectStyle} />
        </Field>
        <label className="inline-flex items-center gap-1.5 text-[12px] font-semibold" style={{ color: 'var(--ink-700)' }}>
          <input type="checkbox" checked={readable} onChange={(e) => setReadable(e.target.checked)} /> Acuse legible
        </label>
        <label className="inline-flex items-center gap-1.5 text-[12px] font-semibold" style={{ color: 'var(--ink-700)' }}>
          <input type="checkbox" checked={external} onChange={(e) => setExternal(e.target.checked)} /> Presentada por fuera
        </label>
        <label className="inline-flex items-center gap-1.5 text-[12px] font-semibold" style={{ color: 'var(--ink-700)' }} title="Desmarcada simula el acuse de recibo corto del robot: sin ingresos ni deducciones, el mes siguiente espera el acuse completo">
          <input type="checkbox" checked={isrFigures} onChange={(e) => setIsrFigures(e.target.checked)} disabled={!readable} /> Acuse completo (cifras del ISR)
        </label>
        <button type="button" onClick={submit} disabled={busy || invalid} className={btnClass} style={primaryBtn}>
          {busy ? <Loader2 size={14} className="animate-spin" /> : <Play size={14} />} Simular presentación
        </button>
        <button type="button" onClick={onCancel} className={btnClass} style={ghostBtn}>Cancelar</button>
      </div>
      <p className="text-[11.5px]" style={{ color: 'var(--ink-500)' }}>
        Con saldo a pagar se fabrica una línea de captura; un número negativo en la vigencia la deja vencida desde el principio.
        {d.fiscalYear <= 2024 && ' Periodo ≤2024: el portal no tiene recibos, así que el mes siguiente esperará el comprobante de pago.'}
        {due > 0 && favor > 0 && ' Un acuse no trae saldo a pagar y saldo a favor a la vez.'}
      </p>
    </div>
  )
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <label className="flex flex-col gap-1">
      <span className="text-[11px] font-bold" style={{ color: 'var(--ink-500)' }}>{label}</span>
      {children}
    </label>
  )
}

function ReleaseSummary({ summary }: { summary: SequenceReleaseSummary }) {
  const blocked = Object.entries(summary.stillBlockedByReason)
  return (
    <div className="rounded-xl px-4 py-3 text-[12.5px] flex flex-col gap-1" style={{ background: 'var(--ink-50)', color: 'var(--ink-700)' }}>
      <div className="font-extrabold" style={{ color: 'var(--ink-900)' }}>
        Barrido {summary.dryRun ? '(simulación)' : '(real)'}: {summary.released} liberada(s) de {summary.candidates} en espera · {summary.chains} cadena(s)
      </div>
      {summary.releasedIds.length > 0 && <div>Ids {summary.dryRun ? 'que se liberarían' : 'liberadas'}: {summary.releasedIds.join(', ')}</div>}
      {blocked.length > 0 && (
        <div>
          Siguen en espera: {blocked.map(([reason, n]) => `${REASON_LABEL[reason] ?? reason} (${n})`).join(' · ')}
        </div>
      )}
      {(summary.errors > 0 || summary.lostRace > 0 || summary.partial) && (
        <div style={{ color: 'var(--danger)' }}>
          {summary.errors > 0 && `${summary.errors} error(es). `}
          {summary.lostRace > 0 && `${summary.lostRace} cambiaron en medio. `}
          {summary.partial && 'Parcial: se llegó al tope de candidatos.'}
        </div>
      )}
    </div>
  )
}

function WatcherSummary({ summary }: { summary: SequenceWatcherSummary }) {
  const reasons = Object.entries(summary.byReason)
  return (
    <div className="rounded-xl px-4 py-3 text-[12.5px] flex flex-col gap-1" style={{ background: 'var(--ink-50)', color: 'var(--ink-700)' }}>
      <div className="font-extrabold" style={{ color: 'var(--ink-900)' }}>
        Vigilante (simulación): {summary.chains} cadena(s) en espera · {summary.readyToRelease} lista(s) para liberar
      </div>
      <div>
        Encolaría: {summary.declScrapes} descarga(s) del portal, {summary.paymentChecks} verificación(es) de pago,{' '}
        {summary.acknowledgmentReads} lectura(s) de acuse. {summary.alreadyQueuedOrCooling} ya en cola o enfriando, {summary.notApplicable} sin aplicar.
      </div>
      {reasons.length > 0 && <div>Por motivo: {reasons.map(([r, n]) => `${REASON_LABEL[r] ?? r} (${n})`).join(' · ')}</div>}
      {!summary.enabled && <div>El vigilante está apagado en este ambiente (RegularizationSequence:Watcher:Enabled).</div>}
    </div>
  )
}
