'use client'

import { Download, Loader2 } from 'lucide-react'
import {
  DIRECTION_LABEL,
  INVOICE_TYPE_LABEL,
  type SpecialDownloadDirection,
  type SpecialDownloadInvoiceType,
} from '@/features/specialDownloads/types'
import { fmtSatDate } from '../canje-baja-regimen/dates'
import { Notice, primaryBtnStyle, secondaryBtn, secondaryBtnStyle } from '../cancelaciones/parts'
import { MONO } from '../constants'
import { Modal } from '../modal'

export const SPECIAL_DOWNLOAD_DISCLAIMER =
  'Esta descarga especial tardará en completarse y no sabemos cuándo termina. No aparece en el flujo natural de descargas: no cuenta en los chips de Descargas SAT, y algunas partes del flujo natural (chips, cobertura, clasificación) no están adaptadas a este tipo de descarga, por lo que pueden no responder igual.'

export interface SpecialDownloadSummary {
  rfc: string
  name: string | null
  startDate: string
  endDate: string
  invoiceTypes: SpecialDownloadInvoiceType[]
  directions: SpecialDownloadDirection[]
}

export function ConfirmSpecialDownloadModal({
  summary,
  loading,
  error,
  onClose,
  onConfirm,
}: {
  summary: SpecialDownloadSummary | null
  loading: boolean
  error: string | null
  onClose: () => void
  onConfirm: () => void
}) {
  return (
    <Modal
      isOpen={summary != null}
      onClose={() => !loading && onClose()}
      title="Iniciar descarga especial"
      maxWidth={560}
      footer={
        <div className="flex justify-end gap-2">
          <button type="button" onClick={onClose} disabled={loading} className={secondaryBtn} style={secondaryBtnStyle}>
            Cancelar
          </button>
          <button
            type="button"
            onClick={onConfirm}
            disabled={loading}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-[13px] font-bold disabled:opacity-60 cursor-pointer transition hover:opacity-90"
            style={primaryBtnStyle}
          >
            {loading ? <Loader2 size={15} className="animate-spin" /> : <Download size={15} />}
            Iniciar descarga
          </button>
        </div>
      }
    >
      {summary && (
        <div className="flex flex-col gap-4">
          <dl className="grid grid-cols-[110px_1fr] gap-x-3 gap-y-2 text-[13px]">
            <dt style={{ color: 'var(--ink-500)' }}>Contribuyente</dt>
            <dd style={{ color: 'var(--foreground)' }}>
              <code style={{ ...MONO, fontSize: '12px' }}>{summary.rfc}</code>
              {summary.name && <span className="block text-[12.5px]" style={{ color: 'var(--ink-700)' }}>{summary.name}</span>}
            </dd>
            <dt style={{ color: 'var(--ink-500)' }}>Rango</dt>
            <dd style={{ color: 'var(--foreground)' }}>
              {fmtSatDate(summary.startDate)} al {fmtSatDate(summary.endDate)}
            </dd>
            <dt style={{ color: 'var(--ink-500)' }}>Tipo</dt>
            <dd style={{ color: 'var(--foreground)' }}>{summary.invoiceTypes.map((t) => INVOICE_TYPE_LABEL[t]).join(' y ')}</dd>
            <dt style={{ color: 'var(--ink-500)' }}>Dirección</dt>
            <dd style={{ color: 'var(--foreground)' }}>{summary.directions.map((d) => DIRECTION_LABEL[d]).join(' y ')}</dd>
          </dl>

          <Notice kind="warning">{SPECIAL_DOWNLOAD_DISCLAIMER}</Notice>

          {error && <Notice kind="danger">{error}</Notice>}
        </div>
      )}
    </Modal>
  )
}
