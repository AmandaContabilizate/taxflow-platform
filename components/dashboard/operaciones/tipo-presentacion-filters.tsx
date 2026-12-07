import { selectStyle } from './purchased-declarations'

export type Presentacion = 'normal' | 'complementaria'
export type TipoFiltro = 'regularizacion' | 'futuro'

export function presentacionFromParams(params: URLSearchParams): Presentacion | undefined {
  const v = params.get('presentacion')
  return v === 'normal' || v === 'complementaria' ? v : undefined
}

export function tipoFromParams(params: URLSearchParams): TipoFiltro | undefined {
  const v = params.get('tipo')
  return v === 'regularizacion' || v === 'futuro' ? v : undefined
}

export function kindFromTipo(tipo: TipoFiltro | undefined): 1 | 2 | undefined {
  return tipo === 'regularizacion' ? 1 : tipo === 'futuro' ? 2 : undefined
}

const SELECT_CLASS = 'px-3 py-2 rounded-lg text-[12.5px] font-semibold'

export function PresentacionFilter({
  value,
  onChange,
}: {
  value: Presentacion | undefined
  onChange: (value: Presentacion | null) => void
}) {
  return (
    <select
      value={value ?? ''}
      onChange={(e) => onChange((e.target.value as Presentacion) || null)}
      className={SELECT_CLASS}
      style={selectStyle}
      aria-label="Presentación"
    >
      <option value="">Normales y complementarias</option>
      <option value="normal">Solo normales</option>
      <option value="complementaria">Solo complementarias</option>
    </select>
  )
}

export function TipoFilter({
  value,
  onChange,
}: {
  value: TipoFiltro | undefined
  onChange: (value: TipoFiltro | null) => void
}) {
  return (
    <select
      value={value ?? ''}
      onChange={(e) => onChange((e.target.value as TipoFiltro) || null)}
      className={SELECT_CLASS}
      style={selectStyle}
      aria-label="Tipo"
    >
      <option value="">Todos los tipos</option>
      <option value="regularizacion">Regularizaciones</option>
      <option value="futuro">A futuro</option>
    </select>
  )
}
