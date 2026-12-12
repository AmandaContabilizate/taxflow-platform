'use client'

import { Download, Loader2, Search } from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { createSpecialDownload } from '@/features/specialDownloads/actions/createSpecialDownload.action'
import { getSpecialDownloadTaxpayer } from '@/features/specialDownloads/actions/getSpecialDownloadTaxpayer.action'
import { useInvalidateSpecialDownloads } from '@/features/specialDownloads/hooks/useSpecialDownloadQueries'
import { RFC_PATTERN, normalizeRfc } from '@/features/specialDownloads/schemas/createSpecialDownload.schema'
import {
  DIRECTION_LABEL,
  INVOICE_TYPE_LABEL,
  SPECIAL_DOWNLOAD_DIRECTIONS,
  SPECIAL_DOWNLOAD_INVOICE_TYPES,
  type SpecialDownloadDirection,
  type SpecialDownloadInvoiceType,
  type SpecialDownloadTaxpayer,
} from '@/features/specialDownloads/types'
import { FieldLabel, Notice, inputStyle, secondaryBtn, secondaryBtnStyle } from '../cancelaciones/parts'
import { MONO } from '../constants'
import { DatePicker } from '../date-picker'
import { Badge, Card } from '../ui'
import { useUrlState } from '../url-state'
import { ConfirmSpecialDownloadModal, type SpecialDownloadSummary } from './confirm-modal'
import { todayMx } from './dates'
import { CLEAR_PREFILL_PATCH, readSpecialDownloadPrefill } from './prefill'

type RfcCheck =
  | { status: 'idle' }
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'done'; taxpayer: SpecialDownloadTaxpayer }

function toggle<T>(list: T[], value: T): T[] {
  return list.includes(value) ? list.filter((v) => v !== value) : [...list, value]
}

function CheckOption({
  checked,
  label,
  disabled,
  onChange,
}: {
  checked: boolean
  label: string
  disabled?: boolean
  onChange: () => void
}) {
  return (
    <label
      className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl text-[13px] font-semibold cursor-pointer select-none"
      style={{
        background: checked ? 'var(--nav-active-bg)' : 'var(--card)',
        color: checked ? 'var(--nav-active-fg)' : 'var(--foreground)',
        border: '1px solid var(--border-strong)',
        opacity: disabled ? 0.6 : 1,
      }}
    >
      <input
        type="checkbox"
        checked={checked}
        onChange={onChange}
        disabled={disabled}
        className="accent-[var(--brand-700)]"
      />
      {label}
    </label>
  )
}

export function SpecialDownloadForm() {
  const { params, setParams } = useUrlState()
  const invalidateHistory = useInvalidateSpecialDownloads()

  // Precarga que manda otra pantalla (p. ej. "Solicitar descarga" del detalle de declaración).
  const [prefill] = useState(() => readSpecialDownloadPrefill(params))
  const [rfcInput, setRfcInput] = useState(prefill.rfc)
  const [check, setCheck] = useState<RfcCheck>({ status: 'idle' })
  const [startDate, setStartDate] = useState(prefill.startDate)
  const [endDate, setEndDate] = useState(prefill.endDate)
  const [invoiceTypes, setInvoiceTypes] = useState<SpecialDownloadInvoiceType[]>([])
  const [directions, setDirections] = useState<SpecialDownloadDirection[]>([])
  const [confirming, setConfirming] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)
  const checkRequest = useRef(0)

  const rfc = normalizeRfc(rfcInput)
  const rfcValid = RFC_PATTERN.test(rfc)
  const today = todayMx()

  const validateRfc = useCallback(async (value: string) => {
    const requestId = ++checkRequest.current
    setCheck({ status: 'loading' })
    const res = await getSpecialDownloadTaxpayer(value)
    if (requestId !== checkRequest.current) return
    setCheck(res.success ? { status: 'done', taxpayer: res.value } : { status: 'error', message: res.error.message })
  }, [])

  // Con precarga, valida el RFC de una vez y quita los parámetros de la URL para que un refresh no la repita.
  useEffect(() => {
    if (!prefill.rfc && !prefill.startDate && !prefill.endDate) return
    setParams(CLEAR_PREFILL_PATCH, { replace: true })
    if (RFC_PATTERN.test(prefill.rfc)) void validateRfc(prefill.rfc)
  }, [prefill, setParams, validateRfc])

  const onRfcChange = (value: string) => {
    checkRequest.current++
    setRfcInput(value.replace(/\s/g, '').toUpperCase())
    setCheck({ status: 'idle' })
    setSuccess(null)
  }

  const rangeError = useMemo(() => {
    if (startDate && startDate > today) return 'La fecha de inicio no puede ser futura.'
    if (endDate && endDate > today) return 'La fecha de fin no puede ser futura.'
    if (startDate && endDate && endDate < startDate) return 'La fecha de fin no puede ser anterior a la de inicio.'
    return null
  }, [startDate, endDate, today])

  const taxpayer = check.status === 'done' ? check.taxpayer : null
  const canSubmit =
    taxpayer != null &&
    taxpayer.canDownload &&
    taxpayer.rfc === rfc &&
    startDate !== '' &&
    endDate !== '' &&
    rangeError == null &&
    invoiceTypes.length > 0 &&
    directions.length > 0

  const summary: SpecialDownloadSummary | null =
    confirming && canSubmit
      ? {
          rfc,
          name: taxpayer?.name ?? null,
          startDate,
          endDate,
          invoiceTypes: SPECIAL_DOWNLOAD_INVOICE_TYPES.filter((t) => invoiceTypes.includes(t)),
          directions: SPECIAL_DOWNLOAD_DIRECTIONS.filter((d) => directions.includes(d)),
        }
      : null

  const openConfirm = () => {
    setSubmitError(null)
    setSuccess(null)
    setConfirming(true)
  }

  const handleConfirm = async () => {
    if (!summary) return
    setSubmitting(true)
    setSubmitError(null)
    const res = await createSpecialDownload({
      rfc: summary.rfc,
      startDate: summary.startDate,
      endDate: summary.endDate,
      invoiceTypes: summary.invoiceTypes,
      directions: summary.directions,
    })
    setSubmitting(false)
    if (!res.success) {
      setSubmitError(res.error.message)
      return
    }
    const tasks = res.value.items.length
    setConfirming(false)
    setSuccess(
      `Solicitud #${res.value.id} registrada para ${summary.rfc}: ${tasks} ${tasks === 1 ? 'tarea quedó en cola' : 'tareas quedaron en cola'}. Sigue su avance en el historial; no sabemos cuándo termina.`,
    )
    setRfcInput('')
    setCheck({ status: 'idle' })
    setStartDate('')
    setEndDate('')
    setInvoiceTypes([])
    setDirections([])
    setParams({ dq: null, dpage: null }, { replace: true })
    void invalidateHistory()
  }

  return (
    <Card>
      <div className="p-5 flex flex-col gap-5">
        <div className="flex items-center gap-2 text-[14.5px] font-extrabold" style={{ color: 'var(--ink-900)' }}>
          <Download size={17} /> Nueva descarga especial
        </div>

        {success && <Notice kind="success">{success}</Notice>}

        <div className="grid gap-4 md:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)_minmax(0,1fr)]">
          <div>
            <FieldLabel>RFC del contribuyente</FieldLabel>
            <div className="flex items-center gap-2">
              <input
                type="text"
                value={rfcInput}
                onChange={(e) => onRfcChange(e.target.value)}
                onBlur={() => {
                  if (rfcValid && check.status === 'idle') void validateRfc(rfc)
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && rfcValid && check.status !== 'loading') void validateRfc(rfc)
                }}
                maxLength={13}
                placeholder="XAXX010101000"
                autoComplete="off"
                spellCheck={false}
                className="w-full px-3 py-2.5 rounded-lg text-[13px] outline-none focus:ring-2 uppercase"
                style={{ ...inputStyle, ...MONO }}
              />
              <button
                type="button"
                onClick={() => void validateRfc(rfc)}
                disabled={!rfcValid || check.status === 'loading'}
                className={`${secondaryBtn} inline-flex items-center gap-2 whitespace-nowrap`}
                style={secondaryBtnStyle}
              >
                {check.status === 'loading' ? <Loader2 size={14} className="animate-spin" /> : <Search size={14} />}
                Validar
              </button>
            </div>
          </div>

          <div>
            <FieldLabel>Desde</FieldLabel>
            <DatePicker value={startDate} onChange={setStartDate} placeholder="Fecha de inicio" />
          </div>

          <div>
            <FieldLabel>Hasta</FieldLabel>
            <DatePicker value={endDate} onChange={setEndDate} placeholder="Fecha de fin" min={startDate || undefined} />
          </div>
        </div>

        {check.status === 'error' && <Notice kind="danger">{check.message}</Notice>}
        {taxpayer && !taxpayer.found && (
          <Notice kind="danger">
            El RFC <b>{taxpayer.rfc}</b> no existe en nuestras cuentas.
          </Notice>
        )}
        {taxpayer && taxpayer.found && (
          <div
            className="rounded-xl px-3.5 py-3 flex items-center gap-2 flex-wrap text-[13px]"
            style={{ background: 'var(--ink-50)', border: '1px solid var(--border)', color: 'var(--ink-700)' }}
          >
            <b style={{ color: 'var(--ink-900)' }}>{taxpayer.name || taxpayer.rfc}</b>
            <Badge kind={taxpayer.hasCiec ? 'brand' : taxpayer.canDownload ? 'default' : 'danger'}>
              {taxpayer.hasCiec ? 'CIEC válida' : 'Sin CIEC válida'}
            </Badge>
            <Badge kind={taxpayer.hasFiel ? 'brand' : taxpayer.canDownload ? 'default' : 'danger'}>
              {taxpayer.hasFiel ? 'e.firma vigente' : 'Sin e.firma vigente'}
            </Badge>
          </div>
        )}
        {taxpayer && taxpayer.found && !taxpayer.canDownload && (
          <Notice kind="danger">
            El contribuyente no tiene CIEC válida ni e.firma vigente: sin un método de autenticación registrado no se
            puede pedir la descarga al SAT.
          </Notice>
        )}
        {rangeError && <Notice kind="danger">{rangeError}</Notice>}

        <div className="grid gap-4 md:grid-cols-2">
          <div>
            <FieldLabel hint="(elige una o ambas)">Qué descargar</FieldLabel>
            <div className="flex flex-wrap gap-2">
              {SPECIAL_DOWNLOAD_INVOICE_TYPES.map((t) => (
                <CheckOption
                  key={t}
                  label={INVOICE_TYPE_LABEL[t]}
                  checked={invoiceTypes.includes(t)}
                  onChange={() => setInvoiceTypes((prev) => toggle(prev, t))}
                />
              ))}
            </div>
          </div>
          <div>
            <FieldLabel hint="(elige una o ambas)">De qué lado</FieldLabel>
            <div className="flex flex-wrap gap-2">
              {SPECIAL_DOWNLOAD_DIRECTIONS.map((d) => (
                <CheckOption
                  key={d}
                  label={DIRECTION_LABEL[d]}
                  checked={directions.includes(d)}
                  onChange={() => setDirections((prev) => toggle(prev, d))}
                />
              ))}
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between gap-3 flex-wrap">
          <div className="text-[12px]" style={{ color: 'var(--ink-500)' }}>
            Valida el RFC antes de iniciar: debe existir y tener CIEC válida o e.firma vigente.
          </div>
          <button
            type="button"
            onClick={openConfirm}
            disabled={!canSubmit}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-[13px] font-bold disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer transition hover:opacity-90"
            style={{ background: 'var(--primary)', color: 'var(--primary-foreground)' }}
          >
            <Download size={15} /> Iniciar
          </button>
        </div>
      </div>

      <ConfirmSpecialDownloadModal
        summary={summary}
        loading={submitting}
        error={submitError}
        onClose={() => setConfirming(false)}
        onConfirm={() => void handleConfirm()}
      />
    </Card>
  )
}
