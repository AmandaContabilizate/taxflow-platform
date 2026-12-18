'use client'

import { Loader2 } from 'lucide-react'
import { useEffect, useState } from 'react'
import { getAnnualDeclarations } from '@/features/annual-declarations/actions/getAnnualDeclarations.action'
import type { AnnualDeclarationItem, PagedAnnualDeclarations } from '@/features/annual-declarations/types'
import { getEquipoOperaciones } from '@/features/operations/actions/getEquipoOperaciones.action'
import { Pagination, SearchBar } from '../clientes/parts'
import { DISPLAY, MONO } from '../constants'
import { fmtDate } from '../declaraciones/parts'
import { AnnualDetailModal } from '../declaraciones/anuales-operaciones/annual-detail-modal'
import { annualStatusBadge } from '../declaraciones/anuales-operaciones/anuales-status'
import { selectStyle } from '../operaciones/select-style'
import { useHasPermission } from '../permissions'
import { Btn, Card, ErrorState, HelpBox, NoAccessState } from '../ui'
import { numParam, useUrlState } from '../url-state'

const READ_CLAIM = 'Contador.ReadTramites'
const ASSIGN_CLAIM = 'AssignAccountant'
const TAKE = 50
const FIRST_YEAR = 2023

const STATUS_OPTIONS = [
  { id: 1, label: 'Pendiente' },
  { id: 2, label: 'En proceso' },
  { id: 3, label: 'Presentada' },
  { id: 4, label: 'Cancelado' },
]

export function DeclaracionesAnualesScreen({ permissions = [] }: { permissions?: string[] }) {
  const canView = useHasPermission(READ_CLAIM)
  const isManager = permissions.includes(ASSIGN_CLAIM)
  const { params, setParams } = useUrlState()
  const year = numParam(params, 'year')
  const statusId = numParam(params, 'estatus')
  const q = params.get('q') ?? ''
  const skip = numParam(params, 'skip') ?? 0

  const [search, setSearch] = useState(q)
  const [accountant, setAccountant] = useState('')
  const [contadores, setContadores] = useState<{ id: string; name: string }[]>([])
  const [data, setData] = useState<PagedAnnualDeclarations | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [selected, setSelected] = useState<AnnualDeclarationItem | null>(null)

  useEffect(() => {
    const id = setTimeout(() => {
      const next = search.trim()
      if (next !== q) setParams({ q: next || null, skip: null }, { replace: true })
    }, 350)
    return () => clearTimeout(id)
  }, [search]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!isManager) return
    const now = new Date()
    void (async () => {
      const res = await getEquipoOperaciones(now.getFullYear(), now.getMonth() + 1)
      if (res.success) setContadores(res.value.miembros.map((m) => ({ id: m.userId, name: m.nombre })))
    })()
  }, [isManager])

  useEffect(() => {
    if (!canView) return
    let cancelled = false
    setLoading(true)
    setError(null)
    void (async () => {
      const res = await getAnnualDeclarations({
        year: year ?? undefined,
        statusId: statusId ?? undefined,
        accountantUserId: isManager ? accountant || undefined : undefined,
        search: q || undefined,
        skip,
        take: TAKE,
      })
      if (cancelled) return
      if (res.success) setData(res.value)
      else setError(res.error.message)
      setLoading(false)
    })()
    return () => {
      cancelled = true
    }
  }, [canView, year, statusId, accountant, q, skip, isManager])

  if (!canView) {
    return (
      <Card>
        <NoAccessState />
      </Card>
    )
  }

  const thisYear = new Date().getFullYear()
  const years = Array.from({ length: Math.max(thisYear - FIRST_YEAR, 0) }, (_, i) => thisYear - 1 - i)
  const items = data?.items ?? []
  const total = data?.total ?? 0
  const totalPages = Math.max(1, Math.ceil(total / TAKE))

  function onChanged(u: { procedureId: number; statusId: number; status: string; completedAt: string | null; documentUrl: string | null }) {
    setData((d) =>
      d ? { ...d, items: d.items.map((i) => (i.procedureId === u.procedureId ? { ...i, ...u } : i)) } : d,
    )
    setSelected((s) => (s && s.procedureId === u.procedureId ? { ...s, ...u } : s))
  }

  return (
    <div className="flex flex-col gap-5 max-w-full">
      <HelpBox>
        Compras de declaración anual de los contribuyentes. Abre una fila para ver la compra, subir el acuse en PDF y
        marcarla como presentada.
      </HelpBox>

      <Card>
        <div className="p-4 flex flex-col sm:flex-row gap-3">
          <div className="flex-1">
            <SearchBar value={search} onChange={setSearch} placeholder="Buscar por nombre, RFC o correo…" />
          </div>
          <select
            value={year ?? ''}
            onChange={(e) => setParams({ year: e.target.value || null, skip: null }, { replace: true })}
            aria-label="Filtrar por ejercicio"
            className="px-3 py-2.5 rounded-lg text-[13px] font-semibold sm:w-[160px] outline-none cursor-pointer"
            style={selectStyle}
          >
            <option value="">Todos los ejercicios</option>
            {years.map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>
          <select
            value={statusId ?? ''}
            onChange={(e) => setParams({ estatus: e.target.value || null, skip: null }, { replace: true })}
            aria-label="Filtrar por estatus"
            className="px-3 py-2.5 rounded-lg text-[13px] font-semibold sm:w-[170px] outline-none cursor-pointer"
            style={selectStyle}
          >
            <option value="">Todos los estatus</option>
            {STATUS_OPTIONS.map((s) => (
              <option key={s.id} value={s.id}>
                {s.label}
              </option>
            ))}
          </select>
          {isManager && (
            <select
              value={accountant}
              onChange={(e) => {
                setAccountant(e.target.value)
                setParams({ skip: null }, { replace: true })
              }}
              aria-label="Filtrar por contador"
              className="px-3 py-2.5 rounded-lg text-[13px] font-semibold sm:w-[220px] outline-none cursor-pointer"
              style={selectStyle}
            >
              <option value="">Todos los contadores</option>
              {contadores.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          )}
        </div>
      </Card>

      <Card>
        <div className="px-5 py-4 border-b" style={{ borderColor: 'var(--border)' }}>
          <div className="text-[15px] font-extrabold" style={{ ...DISPLAY, color: 'var(--ink-900)' }}>
            {loading && !data ? 'Cargando…' : `${total} ${total === 1 ? 'declaración anual' : 'declaraciones anuales'}`}
          </div>
        </div>

        {error ? (
          <ErrorState message={error} />
        ) : loading && !data ? (
          <div className="px-5 py-10 flex items-center justify-center gap-2" style={{ color: 'var(--ink-500)' }}>
            <Loader2 size={18} className="animate-spin" /> Cargando declaraciones…
          </div>
        ) : (
          <div className="overflow-x-auto" style={{ opacity: loading ? 0.6 : 1 }}>
            <table className="w-full text-sm">
              <thead>
                <tr style={{ borderBottom: '1px solid var(--border)' }}>
                  {['Cliente', 'RFC', 'Ejercicio', 'Comprada', 'Contador', 'Estatus', 'Documento', ''].map((h) => (
                    <th key={h} className="px-5 py-3 text-left font-extrabold" style={{ color: 'var(--ink-700)' }}>
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {items.map((r) => (
                  <tr key={r.procedureId} style={{ borderBottom: '1px solid var(--border)' }}>
                    <td className="px-5 py-4">
                      <div className="font-semibold" style={{ color: 'var(--ink-900)' }}>
                        {r.legalName}
                      </div>
                      <div className="text-xs mt-0.5" style={{ color: 'var(--ink-500)' }}>
                        {r.email}
                      </div>
                    </td>
                    <td className="px-5 py-4">
                      <code style={{ ...MONO, fontSize: '11px', color: 'var(--ink-700)' }}>{r.rfc}</code>
                    </td>
                    <td className="px-5 py-4" style={{ color: 'var(--ink-700)' }}>
                      {r.fiscalYear}
                    </td>
                    <td className="px-5 py-4" style={{ color: 'var(--ink-700)' }}>
                      {fmtDate(r.purchasedAt)}
                    </td>
                    <td className="px-5 py-4" style={{ color: 'var(--ink-700)' }}>
                      {r.accountantName ?? '—'}
                    </td>
                    <td className="px-5 py-4">{annualStatusBadge(r.statusId)}</td>
                    <td className="px-5 py-4" style={{ color: 'var(--ink-700)' }}>
                      {r.documentUrl ? 'Sí' : 'No'}
                    </td>
                    <td className="px-5 py-4">
                      <Btn kind="ghost" size="sm" onClick={() => setSelected(r)}>
                        Abrir
                      </Btn>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {!loading && !error && items.length === 0 && (
          <div className="text-center py-8" style={{ color: 'var(--ink-500)' }}>
            No hay declaraciones anuales con esos filtros
          </div>
        )}

        {!error && total > 0 && (
          <Pagination
            page={Math.floor(skip / TAKE) + 1}
            totalPages={totalPages}
            total={total}
            skip={skip}
            take={TAKE}
            itemCount={items.length}
            onPrev={() => setParams({ skip: Math.max(0, skip - TAKE) || null })}
            onNext={() => setParams({ skip: skip + TAKE })}
          />
        )}
      </Card>

      <AnnualDetailModal item={selected} onClose={() => setSelected(null)} onChanged={onChanged} />
    </div>
  )
}
