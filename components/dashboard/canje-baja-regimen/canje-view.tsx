'use client'

import { Loader2 } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { useRegimeCancellationTaxpayers } from '@/features/regimeCancellations/hooks/useRegimeCancellationQueries'
import type {
  RegimeCancellationStatusFilter,
  RegimeCancellationTaxpayer,
} from '@/features/regimeCancellations/types'
import { Pagination, SearchBar } from '../clientes/parts'
import { MONO } from '../constants'
import { fmtDate } from '../declaraciones/parts'
import { useHasPermission } from '../permissions'
import { Card, ErrorState, HelpBox, NoAccessState, Tabs } from '../ui'
import { numParam, useUrlState } from '../url-state'
import { CanjeModal } from './canje-modal'

export const READ_REGIME_CANCELLED_CLAIM = 'ServicioCliente.ReadRegimeCancelled'
export const REDEEM_REGIME_CANCELLED_CLAIM = 'ServicioCliente.RedeemRegimeCancelled'

const PAGE_SIZE = 20
const STATUS_TABS: { label: string; value: RegimeCancellationStatusFilter }[] = [
  { label: 'Pendientes', value: 'pending' },
  { label: 'Canjeados', value: 'redeemed' },
  { label: 'Todos', value: 'all' },
]

const linkBtn = 'text-left underline-offset-2 hover:underline cursor-pointer'

/**
 * SAC → Canje por baja de régimen. Maestro de contribuyentes con declaraciones canceladas (estatus 18)
 * respaldadas por un paquete pagado: se le debe un canje al cliente. Acciones en la primera columna; el
 * RFC y el correo abren el mismo modal. Búsqueda por RFC, correo o nombre y paginación en el servidor.
 * Estado en la URL: `cq` (búsqueda), `cpage`, `cst` (pendientes/canjeados/todos).
 */
export function CanjeBajaRegimenView() {
  const canRead = useHasPermission(READ_REGIME_CANCELLED_CLAIM)
  const canRedeem = useHasPermission(REDEEM_REGIME_CANCELLED_CLAIM)
  const { params, setParams } = useUrlState()

  const q = params.get('cq') ?? ''
  const page = Math.max(numParam(params, 'cpage') ?? 1, 1)
  const statusIndex = Math.max(STATUS_TABS.findIndex((s) => s.value === params.get('cst')), 0)
  const status = STATUS_TABS[statusIndex].value

  const [input, setInput] = useState(q)
  const [open, setOpen] = useState<RegimeCancellationTaxpayer | null>(null)

  useEffect(() => {
    setInput(q)
  }, [q])

  const onSearch = useCallback(
    (next: string) => setParams({ cq: next || null, cpage: null }, { replace: true }),
    [setParams],
  )

  // Debounce; con 1-2 caracteres no se busca (el término corto no filtra nada útil).
  useEffect(() => {
    const trimmed = input.trim()
    if (trimmed === q) return
    if (trimmed.length > 0 && trimmed.length < 3) return
    const handle = setTimeout(() => onSearch(trimmed), 350)
    return () => clearTimeout(handle)
  }, [input, q, onSearch])

  const list = useRegimeCancellationTaxpayers({ status, q, page, pageSize: PAGE_SIZE })
  const items = list.data?.items ?? []
  const total = list.data?.total ?? 0
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE))

  if (!canRead) {
    return (
      <Card>
        <NoAccessState />
      </Card>
    )
  }

  const actionLabel = (t: RegimeCancellationTaxpayer) => (t.pendingCount > 0 && canRedeem ? 'Canjear' : 'Ver')

  return (
    <div className="flex flex-col gap-5">
      <HelpBox>
        Clientes con declaraciones <b>canceladas por baja de régimen</b> (o por alta posterior al mes comprado) que
        siguen respaldadas por un paquete pagado: se les debe un canje. Abre al cliente con <b>Canjear</b>, su RFC
        o su correo, y elige qué se le entrega. Cada declaración se canjea una sola vez y todo queda en bitácora.
      </HelpBox>

      <Card>
        <div className="p-4 flex flex-col gap-3">
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <Tabs
              items={STATUS_TABS.map((s) => s.label)}
              active={statusIndex}
              onChange={(i) => setParams({ cst: STATUS_TABS[i].value === 'pending' ? null : STATUS_TABS[i].value, cpage: null }, { replace: true })}
            />
            {list.data && (
              <div className="text-[12px]" style={{ color: 'var(--ink-500)' }}>
                {list.data.pendingTaxpayers} con canje pendiente · {list.data.redeemedTaxpayers} con canjes hechos
              </div>
            )}
          </div>
          <SearchBar value={input} onChange={setInput} placeholder="Buscar por RFC, correo o nombre…" />
        </div>

        {list.isError ? (
          <ErrorState message={list.error.message} />
        ) : list.isPending ? (
          <div className="px-5 py-10 flex items-center justify-center gap-2" style={{ color: 'var(--ink-500)' }}>
            <Loader2 size={18} className="animate-spin" /> Cargando…
          </div>
        ) : items.length === 0 ? (
          <div className="px-5 pb-8 text-center text-[13px]" style={{ color: 'var(--ink-500)' }}>
            {q ? `No encontramos contribuyentes con “${q}”.` : 'No hay contribuyentes en esta lista.'}
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[900px] text-sm">
                <thead>
                  <tr style={{ borderBottom: '1px solid var(--border)' }}>
                    {['', 'RFC', 'Correo', 'Cliente', 'Pendientes', 'Canjeadas', 'Cancelada desde', 'Regímenes'].map((h, i) => (
                      <th
                        key={`${h}-${i}`}
                        className="px-4 py-3 text-left font-extrabold whitespace-nowrap"
                        style={{ color: 'var(--ink-700)', background: 'var(--card)' }}
                      >
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {items.map((t) => (
                    <tr key={t.taxpayerId} style={{ borderBottom: '1px solid var(--border)' }}>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => setOpen(t)}
                          className="px-3.5 py-2 rounded-xl text-[12.5px] font-bold whitespace-nowrap cursor-pointer"
                          style={{ background: 'var(--card)', border: '1px solid var(--border-strong)', color: 'var(--foreground)' }}
                        >
                          {actionLabel(t)}
                        </button>
                      </td>
                      <td className="px-4 py-3">
                        <button type="button" onClick={() => setOpen(t)} className={linkBtn}>
                          <code style={{ ...MONO, fontSize: '11px', color: 'var(--ink-900)' }}>{t.rfc}</code>
                        </button>
                      </td>
                      <td className="px-4 py-3">
                        {t.ownerEmail ? (
                          <button type="button" onClick={() => setOpen(t)} className={linkBtn} style={{ color: 'var(--ink-900)' }}>
                            {t.ownerEmail}
                          </button>
                        ) : (
                          <span style={{ color: 'var(--ink-500)' }}>—</span>
                        )}
                      </td>
                      <td className="px-4 py-3" style={{ color: 'var(--ink-700)' }}>
                        {t.legalName || t.ownerFullName || '—'}
                      </td>
                      <td className="px-4 py-3 font-bold" style={{ color: t.pendingCount > 0 ? 'var(--ink-900)' : 'var(--ink-500)' }}>
                        {t.pendingCount}
                      </td>
                      <td className="px-4 py-3" style={{ color: 'var(--ink-700)' }}>{t.redeemedCount}</td>
                      <td className="px-4 py-3 whitespace-nowrap" style={{ color: 'var(--ink-700)' }}>
                        {t.oldestPendingCancelledAt ? fmtDate(t.oldestPendingCancelledAt) : '—'}
                      </td>
                      <td className="px-4 py-3" style={{ color: 'var(--ink-700)' }}>
                        {t.pendingRegimeSatCodes.length > 0 ? t.pendingRegimeSatCodes.join(', ') : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pagination
              page={page}
              totalPages={totalPages}
              total={total}
              skip={(page - 1) * PAGE_SIZE}
              take={PAGE_SIZE}
              itemCount={items.length}
              onPrev={() => setParams({ cpage: page > 2 ? page - 1 : null }, { replace: true })}
              onNext={() => setParams({ cpage: page < totalPages ? page + 1 : page }, { replace: true })}
            />
          </>
        )}
      </Card>

      <CanjeModal taxpayer={open} canRedeem={canRedeem} onClose={() => setOpen(null)} />
    </div>
  )
}
