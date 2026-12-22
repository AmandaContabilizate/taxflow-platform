'use client'

import { SearchBar } from '../../clientes/parts'
import { selectStyle } from '../../operaciones/select-style'

export const STATUS_OPTIONS = [
  { id: 1, label: 'Pendiente' },
  { id: 2, label: 'En proceso' },
  { id: 3, label: 'Presentada' },
  { id: 4, label: 'Cancelado' },
]

export function AnualesFiltros({
  search,
  onSearch,
  year,
  years,
  statusId,
  isManager,
  accountant,
  onAccountant,
  contadores,
  onParam,
}: {
  search: string
  onSearch: (v: string) => void
  year: number | null | undefined
  years: number[]
  statusId: number | null | undefined
  isManager: boolean
  accountant: string
  onAccountant: (v: string) => void
  contadores: { id: string; name: string }[]
  onParam: (p: Record<string, string | null>) => void
}) {
  return (
    <div className="p-4 flex flex-col sm:flex-row gap-3">
      <div className="flex-1">
        <SearchBar value={search} onChange={onSearch} placeholder="Buscar por nombre, RFC o correo…" />
      </div>
      <select
        value={year ?? ''}
        onChange={(e) => onParam({ year: e.target.value || null })}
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
        onChange={(e) => onParam({ estatus: e.target.value || null })}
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
            onAccountant(e.target.value)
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
  )
}
