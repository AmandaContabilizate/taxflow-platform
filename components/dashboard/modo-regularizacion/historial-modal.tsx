'use client'

import { Loader2 } from 'lucide-react'
import { useRegularizationModeHistory } from '@/features/regularizationModes/hooks/useRegularizationModeQueries'
import type { RegularizationModeItem } from '@/features/regularizationModes/types'
import { Modal } from '../modal'
import { Badge, ErrorState } from '../ui'
import { fmtDate, MODE_LABEL } from './labels'

/** Historial de cambios de modo de una venta y régimen: lo que eligió el cliente y cada cambio de SAC con su motivo. */
export function HistorialModal({ item, onClose }: { item: RegularizationModeItem | null; onClose: () => void }) {
  const history = useRegularizationModeHistory(item ? { saleId: item.saleId, taxRegimeId: item.taxRegimeId } : null)
  const data = history.data

  return (
    <Modal
      isOpen={item != null}
      onClose={onClose}
      title={`Historial de modo · ${item?.rfc ?? ''}`}
      subtitle={item ? `${item.legalName || item.rfc} · ${item.taxRegimeName} · venta ${item.saleId}` : undefined}
      maxWidth={680}
    >
      {history.isError ? (
        <ErrorState message={history.error.message} />
      ) : history.isPending ? (
        <div className="py-8 flex items-center justify-center gap-2 text-[13px]" style={{ color: 'var(--ink-500)' }}>
          <Loader2 size={16} className="animate-spin" /> Cargando…
        </div>
      ) : data ? (
        <div className="flex flex-col gap-4 text-[13px]" style={{ color: 'var(--ink-700)' }}>
          <div className="flex items-center gap-2 flex-wrap">
            <span>El cliente eligió</span>
            <Badge kind="brand">{MODE_LABEL[data.originalMode]}</Badge>
            <span>el {fmtDate(data.chosenAt)}.</span>
            <span>Modo actual:</span>
            <Badge kind={data.currentMode === 'Sequential' ? 'amber' : 'sky'}>{MODE_LABEL[data.currentMode]}</Badge>
          </div>

          {data.changes.length === 0 ? (
            <div style={{ color: 'var(--ink-500)' }}>Servicio a cliente no ha cambiado esta elección.</div>
          ) : (
            <ol className="flex flex-col gap-3">
              {data.changes.map((c) => (
                <li key={c.id} className="rounded-xl p-3.5" style={{ border: '1px solid var(--border)', background: 'var(--card)' }}>
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div className="font-extrabold" style={{ color: 'var(--ink-900)' }}>
                      {MODE_LABEL[c.fromMode]} → {MODE_LABEL[c.toMode]}
                    </div>
                    <div className="text-[12px]" style={{ color: 'var(--ink-500)' }}>
                      {fmtDate(c.changedAt)} · {c.changedByName || c.changedBy}
                    </div>
                  </div>
                  <p className="mt-1.5">{c.reason}</p>
                  <div className="mt-2 flex items-center gap-2 flex-wrap">
                    {c.heldCount > 0 && <Badge kind="amber">{c.heldCount} frenadas</Badge>}
                    {c.releasedCount > 0 && <Badge kind="brand">{c.releasedCount} dejaron de esperar</Badge>}
                    {c.skippedCount > 0 && <Badge kind="danger">{c.skippedCount} no se pudieron frenar</Badge>}
                  </div>
                </li>
              ))}
            </ol>
          )}
        </div>
      ) : null}
    </Modal>
  )
}
