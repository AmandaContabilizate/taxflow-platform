'use client'

import { Loader2 } from 'lucide-react'
import { useEffect, useState } from 'react'
import { changeRegularizationMode } from '@/features/regularizationModes/actions/changeRegularizationMode.action'
import {
  useInvalidateRegularizationModes,
  useRegularizationModeChangePreview,
} from '@/features/regularizationModes/hooks/useRegularizationModeQueries'
import { REASON_MAX, REASON_MIN } from '@/features/regularizationModes/schemas/change.schema'
import type { ModeChangeResult, RegularizationModeItem } from '@/features/regularizationModes/types'
import { inputStyle, Notice, secondaryBtn, secondaryBtnStyle } from '../cancelaciones/parts'
import { Modal } from '../modal'
import { Badge, ErrorState } from '../ui'
import {
  ACTION_LABEL,
  MODE_LABEL,
  monthLabel,
  NOTE_LABEL,
  otherMode,
  STATUS_LABEL,
  WHY_PREVIOUS_MONTHS,
} from './labels'

const primaryBtn =
  'inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-[13px] font-bold disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer transition hover:opacity-90'

/**
 * Ventana de confirmación del cambio de modo de una venta y régimen. Muestra SIEMPRE, en ambos sentidos, por qué importa
 * el orden (IVA e ISR acumulado salen de las declaraciones anteriores) y, antes de aplicar, el impacto real mes por mes
 * (vista previa del backend). El motivo es obligatorio y queda en la bitácora.
 */
export function CambioModal({
  item,
  canChange,
  onClose,
}: {
  item: RegularizationModeItem | null
  canChange: boolean
  onClose: () => void
}) {
  const target = item ? otherMode(item.mode) : null
  const preview = useRegularizationModeChangePreview(
    item && target ? { saleId: item.saleId, taxRegimeId: item.taxRegimeId, mode: target } : null,
  )
  const invalidate = useInvalidateRegularizationModes()

  const [reason, setReason] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [done, setDone] = useState<ModeChangeResult | null>(null)

  useEffect(() => {
    setReason('')
    setBusy(false)
    setError(null)
    setDone(null)
  }, [item?.choiceId])

  const trimmed = reason.trim()
  const reasonOk = trimmed.length >= REASON_MIN && trimmed.length <= REASON_MAX
  const impact = preview.data
  const toSequential = target === 'Sequential'

  const submit = async () => {
    if (!item || !target || !reasonOk) return
    setBusy(true)
    setError(null)
    const result = await changeRegularizationMode({
      saleId: item.saleId,
      taxRegimeId: item.taxRegimeId,
      mode: target,
      reason: trimmed,
    })
    setBusy(false)
    if (!result.success) {
      setError(
        result.error.statusCode === 403
          ? 'El cambio de modo está apagado en este ambiente (RegularizationSequence:AllowStaffChange).'
          : result.error.message,
      )
      return
    }
    setDone(result.value)
    void invalidate()
  }

  const footer = done ? (
    <button type="button" onClick={onClose} className={secondaryBtn} style={secondaryBtnStyle}>
      Cerrar
    </button>
  ) : (
    <div className="flex items-center justify-end gap-2 flex-wrap">
      <button type="button" onClick={onClose} className={secondaryBtn} style={secondaryBtnStyle}>
        Cancelar
      </button>
      {canChange && target && (
        <button
          type="button"
          onClick={submit}
          disabled={busy || !reasonOk || !impact}
          className={primaryBtn}
          style={{ background: 'var(--primary)', color: 'var(--primary-foreground)' }}
        >
          {busy && <Loader2 size={14} className="animate-spin" />}
          Confirmar cambio a {MODE_LABEL[target].toLowerCase()}
        </button>
      )}
    </div>
  )

  return (
    <Modal
      isOpen={item != null}
      onClose={onClose}
      title={`Cambiar modo · ${item?.rfc ?? ''}`}
      subtitle={
        item && target
          ? `${item.legalName || item.rfc} · ${item.taxRegimeName} · ${MODE_LABEL[item.mode]} → ${MODE_LABEL[target]}`
          : undefined
      }
      maxWidth={760}
      footer={footer}
    >
      <div className="flex flex-col gap-4">
        {done ? (
          <Notice kind="success">
            Modo cambiado a <b>{MODE_LABEL[done.toMode]}</b>.{' '}
            {done.toMode === 'Sequential'
              ? `${done.heldCount} mes(es) volvieron a espera${done.skippedCount > 0 ? `; ${done.skippedCount} no se pudieron frenar` : ''}.`
              : `${done.releasedCount} mes(es) en espera dejan de esperar a los anteriores.`}{' '}
            {done.clientNotified === true && 'Ya se avisó al cliente por correo. '}Quedó en la bitácora.
          </Notice>
        ) : (
          <>
            <Notice kind="warning">
              <div className="flex flex-col gap-1.5">
                <div>{WHY_PREVIOUS_MONTHS}</div>
                {toSequential ? (
                  <div>
                    Con el modo <b>esperar</b>, cada mes sale solo cuando el anterior está presentado, con su acuse completo
                    leído y, si tuvo saldo a pagar, pagado. Los meses que ya estaban en proceso, en revisión o por presentar
                    vuelven a espera y se recalculan cuando les toque.
                  </div>
                ) : (
                  <div>
                    Con el modo <b>de golpe</b>, todos los meses en espera salen a la vez y ninguno espera a su mes anterior:
                    se calcularán sin las cifras acumuladas de los meses previos que aún no estén presentados.
                  </div>
                )}
              </div>
            </Notice>

            {!canChange && (
              <Notice kind="warning">
                Tu rol solo puede consultar. Para cambiar el modo se necesita el permiso de cambio.
              </Notice>
            )}

            {preview.isError ? (
              <ErrorState message={preview.error.message} />
            ) : preview.isPending ? (
              <div className="py-6 flex items-center justify-center gap-2 text-[13px]" style={{ color: 'var(--ink-500)' }}>
                <Loader2 size={16} className="animate-spin" /> Calculando el impacto…
              </div>
            ) : impact ? (
              <div className="flex flex-col gap-3">
                <div className="flex items-center gap-2 flex-wrap text-[12.5px]" style={{ color: 'var(--ink-700)' }}>
                  {toSequential ? (
                    <Badge kind="amber">{impact.toHold} se frenan</Badge>
                  ) : (
                    <Badge kind="brand">{impact.toRelease} dejan de esperar</Badge>
                  )}
                  {impact.alreadyOnHold > 0 && <Badge>{impact.alreadyOnHold} ya en espera</Badge>}
                  {impact.presented > 0 && <Badge kind="sky">{impact.presented} presentadas</Badge>}
                  {impact.blocked > 0 && <Badge kind="danger">{impact.blocked} no se pueden frenar</Badge>}
                  {impact.notAffected > 0 && <Badge>{impact.notAffected} sin cambio</Badge>}
                </div>
                {impact.blocked > 0 && (
                  <Notice kind="warning">
                    Hay meses que el robot ya tomó o que se están enviando al SAT: se dejan como están y los verás marcados abajo.
                  </Notice>
                )}
                <div className="overflow-x-auto rounded-xl" style={{ border: '1px solid var(--border)' }}>
                  <table className="w-full text-[12.5px]">
                    <thead>
                      <tr style={{ borderBottom: '1px solid var(--border)', background: 'var(--card)' }}>
                        {['Mes', 'Estatus', 'Qué pasa'].map((h) => (
                          <th key={h} className="px-3 py-2 text-left font-extrabold" style={{ color: 'var(--ink-700)' }}>
                            {h}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {impact.months.map((m) => (
                        <tr key={m.declarationId} style={{ borderBottom: '1px solid var(--border)' }}>
                          <td className="px-3 py-2 whitespace-nowrap font-semibold" style={{ color: 'var(--ink-900)' }}>
                            {monthLabel(m.fiscalYear, m.month)}
                          </td>
                          <td className="px-3 py-2" style={{ color: 'var(--ink-700)' }}>
                            {STATUS_LABEL[m.statusId] ?? `Estatus ${m.statusId}`}
                          </td>
                          <td className="px-3 py-2" style={{ color: 'var(--ink-700)' }}>
                            <b>{ACTION_LABEL[m.action]}</b>
                            {m.note && <span style={{ color: 'var(--ink-500)' }}> · {NOTE_LABEL[m.note] ?? m.note}</span>}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            ) : null}

            {canChange && (
              <label className="flex flex-col gap-1.5">
                <span className="text-[12.5px] font-bold" style={{ color: 'var(--ink-900)' }}>
                  Motivo del cambio <span style={{ color: 'var(--ink-500)' }}>(obligatorio, queda en la bitácora)</span>
                </span>
                <textarea
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  rows={3}
                  maxLength={REASON_MAX}
                  className="w-full rounded-xl px-3 py-2.5 text-[13px] resize-y"
                  style={inputStyle}
                  placeholder="Ej. El cliente pidió presentar en orden con su contador"
                />
                <span className="text-[11.5px]" style={{ color: reasonOk || trimmed.length === 0 ? 'var(--ink-500)' : 'var(--danger-ink)' }}>
                  {trimmed.length}/{REASON_MAX} · mínimo {REASON_MIN} caracteres
                </span>
              </label>
            )}

            {error && <Notice kind="warning">{error}</Notice>}
          </>
        )}
      </div>
    </Modal>
  )
}
