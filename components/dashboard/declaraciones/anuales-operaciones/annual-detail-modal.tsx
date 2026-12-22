'use client'

import { ExternalLink, Loader2, UploadCloud } from 'lucide-react'
import { useEffect, useState } from 'react'
import { presentAnnualDeclaration } from '@/features/annual-declarations/actions/presentAnnualDeclaration.action'
import type { AnnualDeclarationItem, PresentAnnualResult } from '@/features/annual-declarations/types'
import { Notice, inputStyle } from '../../cancelaciones/parts'
import { MONO } from '../../constants'
import { Modal } from '../../modal'
import { Btn } from '../../ui'
import { fmtDate, money } from '../parts'
import { AnnualDropzone } from './annual-dropzone'
import { annualStatusBadge } from './anuales-status'

const MAX_BYTES = 15 * 1024 * 1024
const CANCELLED = 4
const COMPLETED = 3

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="min-w-0">
      <div className="text-[10.5px] font-extrabold uppercase tracking-wide" style={{ color: 'var(--ink-500)' }}>
        {label}
      </div>
      <div className="text-[13px] font-semibold mt-0.5 break-words" style={{ color: 'var(--ink-900)' }}>
        {children}
      </div>
    </div>
  )
}

export function AnnualDetailModal({
  item,
  onClose,
  onChanged,
}: {
  item: AnnualDeclarationItem | null
  onClose: () => void
  onChanged: (updated: PresentAnnualResult) => void
}) {
  const [file, setFile] = useState<File | null>(null)
  const [notes, setNotes] = useState('')
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [done, setDone] = useState<string | null>(null)
  const procedureId = item?.procedureId

  useEffect(() => {
    setFile(null)
    setNotes(item?.notes ?? '')
    setError(null)
    setDone(null)
  }, [procedureId]) // eslint-disable-line react-hooks/exhaustive-deps

  if (!item) return null

  const presented = item.statusId === COMPLETED
  const cancelled = item.statusId === CANCELLED

  function pick(f: File | undefined) {
    if (!f) return
    setError(null)
    setDone(null)
    const isPdf = f.type === 'application/pdf' || f.name.toLowerCase().endsWith('.pdf')
    if (!isPdf) return setError('El archivo debe ser un PDF.')
    if (f.size === 0) return setError('El archivo está vacío.')
    if (f.size > MAX_BYTES) return setError('El archivo supera el máximo de 15 MB.')
    setFile(f)
  }

  async function upload() {
    if (!item || !file) return
    setUploading(true)
    setError(null)
    setDone(null)
    const fd = new FormData()
    fd.append('file', file)
    const trimmed = notes.trim()
    if (trimmed) fd.append('notes', trimmed)
    else if (item.notes) fd.append('notes', '')
    const res = await presentAnnualDeclaration(item.procedureId, fd)
    setUploading(false)
    if (res.success) {
      setFile(null)
      setDone(presented ? 'Documento reemplazado.' : 'Declaración marcada como presentada.')
      onChanged(res.value)
      setNotes(res.value.notes ?? '')
    } else setError(res.error.message)
  }

  return (
    <Modal isOpen onClose={onClose} title="Declaración anual" maxWidth={640} subtitle={`${item.legalName} · ${item.rfc}`}>
      <div className="flex flex-col gap-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <Field label="Cliente">
            {item.legalName}
            {item.email && (
              <div className="text-xs font-normal" style={{ color: 'var(--ink-500)' }}>
                {item.email}
              </div>
            )}
          </Field>
          <Field label="RFC">
            <code style={MONO}>{item.rfc}</code>
          </Field>
          <Field label="Ejercicio">{item.fiscalYear}</Field>
          <Field label="Venta">#{item.saleId}</Field>
          <Field label="Fecha de compra">{fmtDate(item.purchasedAt)}</Field>
          <Field label="Monto">{money(item.amount)}</Field>
          <Field label="Plan">{item.planName}</Field>
          <Field label="Contador">{item.accountantName ?? 'Sin asignar'}</Field>
          <Field label="Estatus">{annualStatusBadge(item.statusId)}</Field>
          {item.completedAt && <Field label="Presentada">{fmtDate(item.completedAt)}</Field>}
        </div>

        {item.notes && (
          <Field label="Notas">
            <span className="font-normal">{item.notes}</span>
          </Field>
        )}

        {item.documentUrl && (
          <a
            href={item.documentUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 text-[13px] font-bold self-start"
            style={{ color: 'var(--brand-700)' }}
          >
            <ExternalLink size={14} /> Ver documento
          </a>
        )}

        {error && <Notice kind="danger">{error}</Notice>}
        {done && <Notice kind="success">{done}</Notice>}

        {cancelled ? (
          <Notice kind="info">Este trámite está cancelado; no se puede subir documento.</Notice>
        ) : (
          <div className="flex flex-col gap-2.5 pt-3 border-t" style={{ borderColor: 'var(--border)' }}>
            <div className="text-[11px] font-extrabold uppercase tracking-wide" style={{ color: 'var(--ink-500)' }}>
              {presented ? 'Reemplazar documento' : 'Subir acuse y marcar presentada'}
            </div>
            <AnnualDropzone file={file} onPick={pick} />
            <textarea
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              maxLength={1000}
              rows={2}
              placeholder="Notas (opcional)"
              aria-label="Notas"
              className="w-full px-3 py-2 rounded-lg text-[13px]"
              style={inputStyle}
            />
            <div className="flex items-center justify-end gap-2">
              <Btn kind="ghost" onClick={onClose}>
                Cerrar
              </Btn>
              <Btn type="button" disabled={!file || uploading} onClick={upload}>
                {uploading ? <Loader2 size={14} className="animate-spin" /> : <UploadCloud size={14} />}
                {uploading ? 'Subiendo…' : presented ? 'Reemplazar documento' : 'Subir y marcar presentada'}
              </Btn>
            </div>
          </div>
        )}
      </div>
    </Modal>
  )
}
