'use client'

import { Loader2 } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { useSpecialDownloads } from '@/features/specialDownloads/hooks/useSpecialDownloadQueries'
import { DIRECTION_LABEL, INVOICE_TYPE_LABEL } from '@/features/specialDownloads/types'
import { fmtSatDate } from '../canje-baja-regimen/dates'
import { Pagination, SearchBar } from '../clientes/parts'
import { MONO } from '../constants'
import { Badge, Card, ErrorState } from '../ui'
import { numParam, useUrlState } from '../url-state'
import { fmtMxDateTime } from './dates'
import { overallStatus, statusUi } from './status'

const PAGE_SIZE = 20
const HEADERS = ['Solicitada', 'Solicitó', 'RFC', 'Rango', 'Detalle', 'Estado']

export function SpecialDownloadHistory() {
  const { params, setParams } = useUrlState()
  const q = params.get('dq') ?? ''
  const page = Math.max(numParam(params, 'dpage') ?? 1, 1)
  const [input, setInput] = useState(q)

  useEffect(() => {
    setInput(q)
  }, [q])

  const onSearch = useCallback(
    (next: string) => setParams({ dq: next || null, dpage: null }, { replace: true }),
    [setParams],
  )

  useEffect(() => {
    const trimmed = input.trim()
    if (trimmed === q) return
    if (trimmed.length > 0 && trimmed.length < 3) return
    const handle = setTimeout(() => onSearch(trimmed), 350)
    return () => clearTimeout(handle)
  }, [input, q, onSearch])

  const list = useSpecialDownloads({ q, page, pageSize: PAGE_SIZE })
  const items = list.data?.items ?? []
  const total = list.data?.total ?? 0
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE))

  return (
    <Card>
      <div className="p-4 flex flex-col gap-3">
        <div className="text-[14.5px] font-extrabold" style={{ color: 'var(--ink-900)' }}>
          Historial de descargas especiales
        </div>
        <SearchBar value={input} onChange={setInput} placeholder="Buscar por RFC…" />
      </div>

      {list.isError ? (
        <ErrorState message={list.error.message} />
      ) : list.isPending ? (
        <div className="px-5 py-10 flex items-center justify-center gap-2" style={{ color: 'var(--ink-500)' }}>
          <Loader2 size={18} className="animate-spin" /> Cargando…
        </div>
      ) : items.length === 0 ? (
        <div className="px-5 pb-8 text-center text-[13px]" style={{ color: 'var(--ink-500)' }}>
          {q ? `No encontramos descargas especiales de “${q}”.` : 'Todavía no se ha pedido ninguna descarga especial.'}
        </div>
      ) : (
        <>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[960px] text-sm">
              <thead>
                <tr style={{ borderBottom: '1px solid var(--border)' }}>
                  {HEADERS.map((h) => (
                    <th
                      key={h}
                      className="px-4 py-3 text-left font-extrabold whitespace-nowrap"
                      style={{ color: 'var(--ink-700)', background: 'var(--card)' }}
                    >
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {items.map((row) => {
                  const overall = overallStatus(row.details)
                  return (
                    <tr key={row.id} style={{ borderBottom: '1px solid var(--border)' }}>
                      <td className="px-4 py-3 whitespace-nowrap" style={{ color: 'var(--ink-700)' }}>
                        {fmtMxDateTime(row.requestedAt)}
                      </td>
                      <td className="px-4 py-3" style={{ color: 'var(--ink-700)' }}>
                        <div style={{ color: 'var(--ink-900)' }}>{row.requestedByName || row.requestedByEmail || '—'}</div>
                        {row.requestedByName && row.requestedByEmail && (
                          <div className="text-[12px]" style={{ color: 'var(--ink-500)' }}>
                            {row.requestedByEmail}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <code style={{ ...MONO, fontSize: '11px', color: 'var(--ink-900)' }}>{row.rfc}</code>
                        {row.taxpayerName && (
                          <div className="text-[12px]" style={{ color: 'var(--ink-500)' }}>
                            {row.taxpayerName}
                          </div>
                        )}
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap" style={{ color: 'var(--ink-700)' }}>
                        {fmtSatDate(row.startDate)} al {fmtSatDate(row.endDate)}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap gap-1.5">
                          {row.details.map((d) => {
                            const ui = statusUi(d.attemptStatus)
                            return (
                              <span key={`${d.invoiceType}-${d.direction}`} title={d.observations || ui.hint}>
                                <Badge kind={ui.kind}>
                                  {INVOICE_TYPE_LABEL[d.invoiceType]} · {DIRECTION_LABEL[d.direction]} · {ui.label}
                                </Badge>
                              </span>
                            )
                          })}
                        </div>
                      </td>
                      <td className="px-4 py-3 whitespace-nowrap">
                        <span title={overall.hint}>
                          <Badge kind={overall.kind}>{overall.label}</Badge>
                        </span>
                      </td>
                    </tr>
                  )
                })}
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
            onPrev={() => setParams({ dpage: page > 2 ? page - 1 : null }, { replace: true })}
            onNext={() => setParams({ dpage: page < totalPages ? page + 1 : page }, { replace: true })}
          />
        </>
      )}
    </Card>
  )
}
