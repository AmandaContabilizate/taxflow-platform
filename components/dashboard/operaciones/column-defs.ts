/**
 * Selector de columnas compartido por Comprobantes y Recálculo (E5): las dos
 * pantallas muestran los mismos comprobantes y deben ofrecer el mismo picker.
 * Cada pantalla persiste su selección en la URL con su propio prefijo
 * (`cols` / `rcols`), eso no se unifica aquí.
 */
export type ColumnKey =
  | 'tipo'
  | 'comprobante'
  | 'emisor'
  | 'receptor'
  | 'subtotal'
  | 'iva'
  | 'total'
  | 'metodoPago'
  | 'formaPago'
  | 'conceptos'
  | 'clasificacion'
  | 'regimenEmisor'
  | 'regimenReceptor'
  | 'usadaEn'
  | 'usoCfdi'
  | 'version'
  | 'complementos'

export interface ColumnDef {
  key: ColumnKey
  label: string
}

export const COLUMN_DEFS: ColumnDef[] = [
  { key: 'tipo', label: 'Tipo' },
  { key: 'comprobante', label: 'Comprobante' },
  { key: 'emisor', label: 'Emisor' },
  { key: 'receptor', label: 'Receptor' },
  { key: 'subtotal', label: 'Subtotal' },
  { key: 'iva', label: 'IVA' },
  { key: 'total', label: 'Total' },
  { key: 'metodoPago', label: 'Método de pago' },
  { key: 'formaPago', label: 'Forma de pago' },
  { key: 'conceptos', label: 'Conceptos' },
  { key: 'clasificacion', label: 'Clasificación' },
  { key: 'regimenEmisor', label: 'Régimen del emisor' },
  { key: 'regimenReceptor', label: 'Régimen del receptor' },
  { key: 'usadaEn', label: 'Usada en otro cálculo' },
  { key: 'usoCfdi', label: 'Uso de CFDI' },
  // Columna "VERSION CFDI" del catálogo del contador: 3.3 o 4.0 (retenciones: 1.0 o 2.0).
  { key: 'version', label: 'Versión CFDI' },
]

/**
 * Complementos que trae el XML (monedero de combustible, nómina, INE…). Solo la pestaña Comprobantes la
 * ofrece: Recálculo lee otra consulta que no trae el registro de complementos, así que NO va en
 * COLUMN_DEFS (que Recálculo usa completo).
 */
export const COMPLEMENTOS_COLUMN: ColumnDef = { key: 'complementos', label: 'Complementos' }

export const COMPROBANTES_COLUMN_DEFS: ColumnDef[] = [...COLUMN_DEFS, COMPLEMENTOS_COLUMN]
