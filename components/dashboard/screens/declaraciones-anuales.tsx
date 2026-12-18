'use client'

import { Loader2 } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { getAnnualDeclarations } from '@/features/annual-declarations/actions/getAnnualDeclarations.action'
import type { AnnualDeclarationItem, PagedAnnualDeclarations, PresentAnnualResult } from '@/features/annual-declarations/types'
import { getEquipoOperaciones } from '@/features/operations/actions/getEquipoOperaciones.action'
import { Pagination } from '../clientes/parts'
import { DISPLAY } from '../constants'
import { AnnualDetailModal } from '../declaraciones/anuales-operaciones/annual-detail-modal'
import { AnualesFiltros } from '../declaraciones/anuales-operaciones/anuales-filtros'
import { AnualesTabla } from '../declaraciones/anuales-operaciones/anuales-tabla'
import { useHasPermission } from '../permissions'
import { Card, ErrorState, HelpBox, NoAccessState } from '../ui'
import { numParam, useUrlState } from '../url-state'

const READ_CLAIM = 'Contador.ReadTramites'
const ASSIGN_CLAIM = 'AssignAccountant'
const TAKE = 50
const FIRST_YEAR = 2023

const URL_MAX_AGE_MS = 10 * 60 * 1000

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
  const loadedAt = useRef(0)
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

  const query = {
    year: year ?? undefined,
    statusId: statusId ?? undefined,
    accountantUserId: isManager ? accountant || undefined : undefined,
    search: q || undefined,
    skip,
    take: TAKE,
  }

  useEffect(() => {
    if (!canView) return
    let cancelled = false
    setLoading(true)
    setError(null)
    void (async () => {
      const res = await getAnnualDeclarations(query)
      if (cancelled) return
      if (res.success) {
        loadedAt.current = Date.now()
        setData(res.value)
      }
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

  function onChanged(u: PresentAnnualResult) {
    setData((d) =>
      d ? { ...d, items: d.items.map((i) => (i.procedureId === u.procedureId ? { ...i, ...u } : i)) } : d,
    )
    setSelected((s) => (s && s.procedureId === u.procedureId ? { ...s, ...u } : s))
  }

  async function open(r: AnnualDeclarationItem) {
    setSelected(r)
    if (Date.now() - loadedAt.current < URL_MAX_AGE_MS) return
    const res = await getAnnualDeclarations(query)
    if (!res.success) return
    loadedAt.current = Date.now()
    setData(res.value)
    const fresh = res.value.items.find((i) => i.procedureId === r.procedureId)
    if (fresh) setSelected((s) => (s && s.procedureId === r.procedureId ? fresh : s))
  }

  return (
    <div className="flex flex-col gap-5 max-w-full">
      <HelpBox>
        Compras de declaración anual de los contribuyentes. Abre una fila para ver la compra, subir el acuse en PDF y
        marcarla como presentada.
      </HelpBox>

      <Card>
        <AnualesFiltros
          search={search}
          onSearch={setSearch}
          year={year}
          years={years}
          statusId={statusId}
          isManager={isManager}
          accountant={accountant}
          onAccountant={(v) => {
            setAccountant(v)
            setParams({ skip: null }, { replace: true })
          }}
          contadores={contadores}
          onParam={(p) => setParams({ ...p, skip: null }, { replace: true })}
        />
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
          <AnualesTabla items={items} loading={loading} onOpen={open} />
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
