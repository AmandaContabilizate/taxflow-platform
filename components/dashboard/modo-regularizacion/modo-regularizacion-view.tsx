'use client'

import { Loader2 } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import {
  usePendingRegularizationChoices,
  useRegularizationModes,
} from '@/features/regularizationModes/hooks/useRegularizationModeQueries'
import type { PendingChoice, RegularizationModeItem } from '@/features/regularizationModes/types'
import { Pagination, SearchBar } from '../clientes/parts'
import { inputStyle } from '../cancelaciones/parts'
import { MONO } from '../constants'
import { useHasPermission } from '../permissions'
import { Badge, Card, ErrorState, HelpBox, NoAccessState, Tabs } from '../ui'
import { numParam, useUrlState } from '../url-state'
import { CambioModal } from './cambio-modal'
import { HistorialModal } from './historial-modal'
import { fmtDate, MODE_LABEL, monthLabel, otherMode, WHY_PREVIOUS_MONTHS } from './labels'

export const READ_REGULARIZATION_MODE_CLAIM = 'ServicioCliente.ReadRegularizationMode'
export const CHANGE_REGULARIZATION_MODE_CLAIM = 'ServicioCliente.ChangeRegularizationMode'

const PAGE_SIZE = 20
const VISTAS = ['Con elección del cliente', 'Esperan decisión del cliente']

const linkBtn = 'text-left underline-offset-2 hover:underline cursor-pointer'
const rowBtn = 'px-3.5 py-2 rounded-xl text-[12.5px] font-bold whitespace-nowrap cursor-pointer'
const rowBtnStyle = { background: 'var(--card)', border: '1px solid var(--border-strong)', color: 'var(--foreground)' } as const

/** Días esperando la decisión del cliente → color del aviso: una semana ámbar, dos o más rojo. */
const waitingKind = (days: number) => (days >= 14 ? 'danger' : days >= 7 ? 'amber' : 'default')

/**
 * Centro de operaciones → Modo de regularización (SAC). Dos vistas:
 *  · "Con elección del cliente": una fila por venta y régimen con su modo y cuántos meses hay en espera, en curso y
 *    presentados; acciones en la primera columna (cambiar de modo, historial).
 *  · "Esperan decisión del cliente": seguimiento de regularizaciones en espera cuyo cliente todavía no eligió. NO se están
 *    ejecutando; SAC no puede elegir por él, solo ver cuáles y desde cuándo.
 * Estado en la URL: `mrq` (RFC), `mrpage`, `mrmode`, `mrchg` (solo cambiados), `mrv` (pendientes).
 */
export function ModoRegularizacionView() {
  const canRead = useHasPermission(READ_REGULARIZATION_MODE_CLAIM)
  const canChange = useHasPermission(CHANGE_REGULARIZATION_MODE_CLAIM)
  const { params, setParams } = useUrlState()

  const q = params.get('mrq') ?? ''
  const page = Math.max(numParam(params, 'mrpage') ?? 1, 1)
  const mode = params.get('mrmode') === 'Sequential' || params.get('mrmode') === 'AllAtOnce' ? (params.get('mrmode') as string) : ''
  const onlyChanged = params.get('mrchg') === '1'
  const vista = params.get('mrv') === 'pendientes' ? 1 : 0

  const [input, setInput] = useState(q)
  const [changing, setChanging] = useState<RegularizationModeItem | null>(null)
  const [history, setHistory] = useState<RegularizationModeItem | null>(null)

  useEffect(() => {
    setInput(q)
  }, [q])

  const onSearch = useCallback(
    (next: string) => setParams({ mrq: next || null, mrpage: null }, { replace: true }),
    [setParams],
  )

  // Debounce; con 1-2 caracteres no se busca (no filtra nada útil).
  useEffect(() => {
    const trimmed = input.trim()
    if (trimmed === q) return
    if (trimmed.length > 0 && trimmed.length < 3) return
    const handle = setTimeout(() => onSearch(trimmed), 350)
    return () => clearTimeout(handle)
  }, [input, q, onSearch])

  const list = useRegularizationModes({ rfc: q, mode, onlyChanged, page, pageSize: PAGE_SIZE })
  const pending = usePendingRegularizationChoices(q, canRead)

  if (!canRead) {
    return (
      <Card>
        <NoAccessState />
      </Card>
    )
  }

  const items = list.data?.items ?? []
  const total = list.data?.total ?? 0
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE))
  const pendingItems = pending.data ?? []
  const tabs = [VISTAS[0], `${VISTAS[1]}${pending.data ? ` (${pendingItems.length})` : ''}`]

  return (
    <div className="flex flex-col gap-5">
      <HelpBox>
        Aquí ves cómo presenta cada cliente sus <b>regularizaciones del 612</b>: <b>esperar</b> (mes por mes) o <b>de golpe</b>. La
        primera decisión es siempre del cliente; Servicio a cliente puede <b>cambiarla</b> después, con motivo, y todo queda en bitácora.{' '}
        {WHY_PREVIOUS_MONTHS}
      </HelpBox>

      <Card>
        <div className="p-4 flex flex-col gap-3">
          <div className="flex items-center justify-between gap-3 flex-wrap">
            <Tabs
              items={tabs}
              active={vista}
              onChange={(i) => setParams({ mrv: i === 1 ? 'pendientes' : null, mrpage: null }, { replace: true })}
            />
            {vista === 0 && list.data && (
              <div className="text-[12px]" style={{ color: 'var(--ink-500)' }}>
                {total} venta(s) con elección
              </div>
            )}
          </div>
          <div className="flex items-center gap-3 flex-wrap">
            <div className="flex-1 min-w-[240px]">
              <SearchBar value={input} onChange={setInput} placeholder="Buscar por RFC…" />
            </div>
            {vista === 0 && (
              <>
                <select
                  value={mode}
                  onChange={(e) => setParams({ mrmode: e.target.value || null, mrpage: null }, { replace: true })}
                  className="rounded-xl px-3 py-2.5 text-[13px]"
                  style={inputStyle}
                  aria-label="Filtrar por modo"
                >
                  <option value="">Todos los modos</option>
                  <option value="Sequential">{MODE_LABEL.Sequential}</option>
                  <option value="AllAtOnce">{MODE_LABEL.AllAtOnce}</option>
                </select>
                <label className="inline-flex items-center gap-1.5 text-[12.5px] font-semibold" style={{ color: 'var(--ink-700)' }}>
                  <input
                    type="checkbox"
                    checked={onlyChanged}
                    onChange={(e) => setParams({ mrchg: e.target.checked ? '1' : null, mrpage: null }, { replace: true })}
                  />{' '}
                  Solo los que cambió SAC
                </label>
              </>
            )}
          </div>
        </div>

        {vista === 1 ? (
          <PendingTable query={pending} items={pendingItems} q={q} />
        ) : list.isError ? (
          <ErrorState message={list.error.message} />
        ) : list.isPending ? (
          <Loading />
        ) : items.length === 0 ? (
          <Empty text={q || mode || onlyChanged ? 'No encontramos ventas con esos filtros.' : 'Todavía no hay ventas con elección del cliente.'} />
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[960px] text-sm">
                <thead>
                  <tr style={{ borderBottom: '1px solid var(--border)' }}>
                    {['', 'RFC', 'Cliente', 'Régimen', 'Modo', 'En espera', 'En curso', 'Presentadas', 'Último cambio'].map((h, i) => (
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
                  {items.map((it) => (
                    <tr key={it.choiceId} style={{ borderBottom: '1px solid var(--border)' }}>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <div className="flex items-center gap-2">
                          {canChange && (
                            <button type="button" onClick={() => setChanging(it)} className={rowBtn} style={rowBtnStyle}>
                              Cambiar a {MODE_LABEL[otherMode(it.mode)].toLowerCase()}
                            </button>
                          )}
                          <button type="button" onClick={() => setHistory(it)} className={rowBtn} style={rowBtnStyle}>
                            Historial{it.changes > 0 ? ` (${it.changes})` : ''}
                          </button>
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <button type="button" onClick={() => setHistory(it)} className={linkBtn}>
                          <code style={{ ...MONO, fontSize: '11px', color: 'var(--ink-900)' }}>{it.rfc}</code>
                        </button>
                      </td>
                      <td className="px-4 py-3" style={{ color: 'var(--ink-700)' }}>{it.legalName || '—'}</td>
                      <td className="px-4 py-3" style={{ color: 'var(--ink-700)' }}>{it.taxRegimeName}</td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <Badge kind={it.mode === 'Sequential' ? 'amber' : 'sky'}>{MODE_LABEL[it.mode]}</Badge>
                      </td>
                      <td className="px-4 py-3 font-bold" style={{ color: it.onHold > 0 ? 'var(--ink-900)' : 'var(--ink-500)' }}>{it.onHold}</td>
                      <td className="px-4 py-3" style={{ color: 'var(--ink-700)' }}>{it.inFlight}</td>
                      <td className="px-4 py-3" style={{ color: 'var(--ink-700)' }}>{it.presented}</td>
                      <td className="px-4 py-3 whitespace-nowrap" style={{ color: 'var(--ink-700)' }}>
                        {it.changedAt ? (
                          <>
                            {fmtDate(it.changedAt)}
                            {it.changedByName && <span style={{ color: 'var(--ink-500)' }}> · {it.changedByName}</span>}
                          </>
                        ) : (
                          <span style={{ color: 'var(--ink-500)' }}>Sin cambios</span>
                        )}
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
              onPrev={() => setParams({ mrpage: page > 2 ? page - 1 : null }, { replace: true })}
              onNext={() => setParams({ mrpage: page < totalPages ? page + 1 : page }, { replace: true })}
            />
          </>
        )}
      </Card>

      <CambioModal item={changing} canChange={canChange} onClose={() => setChanging(null)} />
      <HistorialModal item={history} onClose={() => setHistory(null)} />
    </div>
  )
}

function Loading() {
  return (
    <div className="px-5 py-10 flex items-center justify-center gap-2" style={{ color: 'var(--ink-500)' }}>
      <Loader2 size={18} className="animate-spin" /> Cargando…
    </div>
  )
}

function Empty({ text }: { text: string }) {
  return (
    <div className="px-5 pb-8 text-center text-[13px]" style={{ color: 'var(--ink-500)' }}>
      {text}
    </div>
  )
}

/**
 * Seguimiento (solo lectura): regularizaciones en espera cuyo cliente aún no eligió. Mientras no decida, no se ejecutan;
 * por eso aquí no hay acciones: SAC solo ve cuáles son y cuántos días llevan esperando.
 */
function PendingTable({
  query,
  items,
  q,
}: {
  query: { isError: boolean; isPending: boolean; error: Error | null }
  items: PendingChoice[]
  q: string
}) {
  if (query.isError) return <ErrorState message={query.error?.message ?? 'No pudimos cargar el seguimiento.'} />
  if (query.isPending) return <Loading />

  return (
    <>
      <div className="px-4 pb-3 text-[12.5px]" style={{ color: 'var(--ink-700)' }}>
        Estas regularizaciones <b>no se están ejecutando</b> porque el cliente todavía no decide cómo presentarlas. Servicio a
        cliente no puede elegir por él; aquí solo se les da seguimiento. Se ordenan por los días que llevan esperando.
      </div>
      {items.length === 0 ? (
        <Empty text={q ? `No encontramos clientes pendientes con “${q}”.` : 'Ningún cliente está pendiente de decidir.'} />
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[900px] text-sm">
            <thead>
              <tr style={{ borderBottom: '1px solid var(--border)' }}>
                {['RFC', 'Cliente', 'Régimen', 'Meses en espera', 'Esperando desde', 'Días'].map((h) => (
                  <th key={h} className="px-4 py-3 text-left font-extrabold whitespace-nowrap" style={{ color: 'var(--ink-700)', background: 'var(--card)' }}>
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {items.map((p) => (
                <tr key={`${p.saleId}-${p.taxRegimeId}`} style={{ borderBottom: '1px solid var(--border)' }}>
                  <td className="px-4 py-3">
                    <code style={{ ...MONO, fontSize: '11px', color: 'var(--ink-900)' }}>{p.rfc}</code>
                  </td>
                  <td className="px-4 py-3" style={{ color: 'var(--ink-700)' }}>{p.legalName || '—'}</td>
                  <td className="px-4 py-3" style={{ color: 'var(--ink-700)' }}>{p.taxRegimeName}</td>
                  <td className="px-4 py-3" style={{ color: 'var(--ink-700)' }}>
                    <span className="font-bold" style={{ color: 'var(--ink-900)' }}>{p.months.length}</span>
                    <span style={{ color: 'var(--ink-500)' }}>
                      {' · '}
                      {p.months.slice(0, 3).map((m) => monthLabel(m.fiscalYear, m.month)).join(', ')}
                      {p.months.length > 3 ? '…' : ''}
                    </span>
                  </td>
                  <td className="px-4 py-3 whitespace-nowrap" style={{ color: 'var(--ink-700)' }}>{fmtDate(p.waitingSince)}</td>
                  <td className="px-4 py-3">
                    <Badge kind={waitingKind(p.waitingDays)}>{p.waitingDays} d</Badge>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  )
}
