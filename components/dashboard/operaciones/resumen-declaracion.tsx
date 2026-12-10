'use client'

import {
  Calculator,
  CheckCircle2,
  CircleDollarSign,
  FileCheck2,
  FileText,
  Loader2,
  Send,
  Table2,
} from 'lucide-react'
import { memo, useMemo, useState } from 'react'
import { leyendaIvaNoAplicaContador } from '@/features/declaration-report/lib/ivaNoAplica'
import { isIvaDefinitiva } from '@/features/declaration-report/lib/reportDetail'
import {
  useDeclarationCalculations,
  useDeclarationInvoiceCount,
} from '@/features/declarations/hooks/useDeclarationQueries'
import type { DeclarationCalculations, DeclarationGeneral, Money } from '@/features/operations/types'
import { DISPLAY, MONO } from '../constants'
import { Card } from '../ui'
import { read612 } from './calc-612'
import { type Json, money, num, percent, subObject } from './calc-read'
import { type BreakdownSpec, BreakdownTooltip } from './calc-breakdown'
import {
  ISR_626_SIN_SALDO_A_FAVOR,
  InfoHint,
  ingresosBreakdown626,
  isrCargoBreakdown,
  isrCausadoBreakdown626,
  readIsr626,
} from './isr-626'
import { REGIMEN_612, InlineNotice } from './parts-612'

/* -------------------------------------------------------------------------- */
/*  Lectura de los cálculos                                                    */
/* -------------------------------------------------------------------------- */

const ISR_SECTIONS = ['serviceGround', 'serviceLodging', 'serviceAlienation']

/** Suma la misma llave en los tres regímenes de ISR; null si ninguno la trae. */
function sumSections(isr: Json | null, keys: string[]): number | null {
  if (!isr) return null
  let total: number | null = null
  for (const section of ISR_SECTIONS) {
    const obj = subObject(isr, [section])
    if (!obj || obj === isr) continue
    const v = num(obj, keys)
    if (v != null) total = (total ?? 0) + v
  }
  return total
}

/** Tasa de ISR del primer régimen que declare ingresos; sirve de referencia. */
function isrRate(isr: Json | null): number | null {
  if (!isr) return null
  for (const section of ISR_SECTIONS) {
    const obj = subObject(isr, [section])
    if (!obj || obj === isr) continue
    const ingresos = num(obj, ['totalService'])
    if (ingresos != null && ingresos > 0) {
      const rate = num(obj, ['ISR.porcentage'])
      if (rate != null) return rate
    }
  }
  return null
}

interface Resumen {
  ingresos: number | null
  egresos: number | null
  ivaTrasladado: number | null
  ivaAcreditable: number | null
  /** IVA que retuvo la plataforma (625); se resta del trasladado. */
  ivaRetenido: number | null
  /** Saldo a favor de periodos anteriores (625); se resta del trasladado. */
  ivaSaldoPrevio: number | null
  /** 625 en pago definitivo: el IVA sale por servicio y no hay acreditamiento. */
  ivaDefinitiva: boolean
  isrCausado: number | null
  isrRetenciones: number | null
  isrCargo: number | null
  ivaPagar: number | null
  tasaIsr: number | null
  total: number | null
  /** 612: la base sale de los acumulados, no de ingresos − egresos del mes. */
  baseGravable?: number | null
  /** 612: acumulados que forman la base, en el orden de la fórmula. */
  baseOperandos?: (number | null)[]
  /** 612: los pagos provisionales anteriores también se restan del ISR causado. */
  isrPagosPrevios?: number | null
  /** Cómo se llama el IVA retenido en la fórmula ("retenido por plataforma" en el 625). */
  etiquetaRetenido?: string
  /** 626: las retenciones superan al ISR causado; el ISR del mes se presenta en 0 (sin saldo a favor). */
  isrSinSaldoAFavor?: boolean
  /** 626: IVA a favor del periodo (positivo). No se resta del ISR ni del total a pagar. */
  ivaFavor?: number | null
}

/**
 * El total a pagar se suma de los cálculos. `/general` solo es respaldo cuando no hay
 * cálculo (y es un número > 0): antes ganaba él y, tras recalcular, el resumen seguía
 * con el total viejo.
 */
/**
 * Fórmula del IVA tal como la calcula el clasificador. En el 625 provisional el
 * neto descuenta además lo retenido por la plataforma y el saldo a favor previo
 * (totalIva = ivaCaused − retentionPlataform − ivaExpenseTotal − ivaPeriodsPrevius);
 * sin esos dos, la resta en pantalla no daba el IVA a pagar.
 */
function ivaFormula(r: Resumen): string {
  if (r.ivaDefinitiva) return 'Suma del IVA de cada servicio (sin acreditamiento)'
  if (r.ivaRetenido == null && r.ivaSaldoPrevio == null) return 'IVA trasladado − IVA acreditable'
  return `IVA trasladado − ${r.etiquetaRetenido ?? 'retenido por plataforma'} − IVA acreditable − saldo a favor previo`
}

function ivaOperands(r: Resumen, fmt: (n: number | null) => string): string {
  if (r.ivaDefinitiva) return fmt(r.ivaTrasladado)
  if (r.ivaRetenido == null && r.ivaSaldoPrevio == null) return `${fmt(r.ivaTrasladado)} − ${fmt(r.ivaAcreditable)}`
  return `${fmt(r.ivaTrasladado)} − ${fmt(r.ivaRetenido)} − ${fmt(r.ivaAcreditable)} − ${fmt(r.ivaSaldoPrevio)}`
}

function totalAPagar(generalTotal: Money, isrCargo: number | null, ivaPagar: number | null) {
  if (isrCargo != null || ivaPagar != null) return (isrCargo ?? 0) + (ivaPagar ?? 0)
  const generalNumber =
    typeof generalTotal === 'string' ? Number(generalTotal) : typeof generalTotal === 'number' ? generalTotal : null
  return generalNumber != null && Number.isFinite(generalNumber) && generalNumber > 0 ? generalNumber : null
}

/**
 * RESICO (626): el JSON no tiene nada en común con el del 625 — ni sub-objetos
 * por tipo de servicio ni `ivaCaused`. Se lee con sus propias llaves; campo
 * ausente → null → "—".
 */
function readResumen626(calc: DeclarationCalculations | null, generalTotal: Money): Resumen {
  const iva = (calc?.iva ?? null) as Json | null
  const isr = (calc?.isr ?? null) as Json | null

  const ingresosGravados = [
    num(iva, ['subtotalIncome16']),
    num(iva, ['subtotalIncome0']),
    num(iva, ['subtotalIncomeExento']),
  ].filter((n): n is number => n != null)

  const ingresos =
    num(isr, ['incomesSubtotalAutorized']) ??
    (ingresosGravados.length > 0 ? ingresosGravados.reduce((a, b) => a + b, 0) : null)

  // El ISR a cargo se netea aquí (nunca negativo): ver readIsr626 para las filas viejas.
  const isr626 = readIsr626(isr)
  const isrCargo = isr626.cargo
  // `totalIVA` viene con signo (negativo = a favor). Lo que se paga es solo la parte positiva: el
  // backend guarda TotalDeclaration = ISR a cargo + IVA a cargo, sin restar el IVA a favor.
  const totalIva = num(iva, ['totalIVA'])
  const ivaPagar = totalIva == null ? null : Math.max(totalIva, 0)
  const ivaFavor = totalIva == null ? null : Math.max(-totalIva, 0)
  const trasladado16 = num(iva, ['totalTaxe16'])
  const trasladado8 = num(iva, ['totalTaxe8'])

  return {
    ingresos,
    // En RESICO no hay deducciones autorizadas por gasto: solo se muestra si el
    // motor devolvió algo.
    egresos: num(isr, ['expensesSubtotalAutorized', 'expensesAccumulatedsTotal']),
    // 16% + 8%: antes solo se mostraba el 16% y la resta de IVA neto no cuadraba.
    ivaTrasladado: trasladado16 == null && trasladado8 == null ? null : (trasladado16 ?? 0) + (trasladado8 ?? 0),
    ivaAcreditable: num(iva, ['totalIvaCreditable']),
    // El IVA neto del 626 también descuenta lo retenido y el saldo a favor de periodos anteriores.
    ivaRetenido: iva ? (num(iva, ['totalIvaRetained']) ?? 0) : null,
    ivaSaldoPrevio: iva ? (num(iva, ['IVAMonthsPrev']) ?? 0) : null,
    ivaDefinitiva: false,
    etiquetaRetenido: 'IVA retenido',
    isrCausado: isr626.causado,
    isrRetenciones: isr626.retenciones,
    isrCargo,
    isrSinSaldoAFavor: isr626.sinSaldoAFavor,
    ivaPagar,
    ivaFavor,
    tasaIsr: num(isr, ['ISR.porcentage']),
    total: totalAPagar(generalTotal, isrCargo, ivaPagar),
  }
}

/** 625 (Plataformas Tecnológicas): la forma histórica, intacta. */
function readResumen625(calc: DeclarationCalculations | null, generalTotal: Money): Resumen {
  const iva = (calc?.iva ?? null) as Json | null
  const isr = (calc?.isr ?? null) as Json | null

  const ingresos = num(isr, ['totalIncomes']) ?? num(iva, ['totalIncomes'])
  // El motor no expone la base de gastos, solo su IVA; se deduce con la tasa
  // del periodo cuando ambas existen.
  const ivaAcreditable = num(iva, ['ivaExpenseTotal'])
  const tasaIva = num(iva, ['optionIva.porcentage'])
  const egresos =
    num(iva, ['totalExpenses', 'expenseTotal', 'subtotalExpenses']) ??
    (ivaAcreditable != null && tasaIva != null && tasaIva > 0
      ? ivaAcreditable / (Math.abs(tasaIva) <= 1 ? tasaIva : tasaIva / 100)
      : null)

  const isrCargo = num(isr, ['totalIsr']) ?? sumSections(isr, ['totalIsr'])
  // El clasificador calcula las dos modalidades. En definitiva el IVA es el de
  // `ivaDefinitiva` (suma del IVA de cada servicio) y no se acredita nada; la raíz es la
  // provisional. Mismo criterio que el back (TotalIvaDeLaModalidad) y el reporte del
  // cliente (reportDetail).
  const definitiva = isIvaDefinitiva(iva)
  const ivaPagar = definitiva ? num(iva, ['ivaDefinitiva.totalIva']) : num(iva, ['totalIva'])

  return {
    ingresos,
    egresos,
    ivaTrasladado: definitiva ? ivaPagar : num(iva, ['ivaCaused']),
    ivaAcreditable: definitiva ? 0 : ivaAcreditable,
    ivaRetenido: definitiva ? 0 : num(iva, ['retentionPlataform']),
    ivaSaldoPrevio: definitiva ? 0 : num(iva, ['ivaPeriodsPrevius']),
    ivaDefinitiva: definitiva,
    isrCausado: sumSections(isr, ['ISR.isrCaused']),
    isrRetenciones: sumSections(isr, ['totalRetained']),
    isrCargo,
    ivaPagar,
    tasaIsr: isrRate(isr),
    total: totalAPagar(generalTotal, isrCargo, ivaPagar),
  }
}

/** 612 (Actividad empresarial y profesional): mismo lector que la pestaña Cálculos. */
function readResumen612(calc: DeclarationCalculations | null, generalTotal: Money): Resumen {
  const { iva, isr } = read612(calc)
  return {
    ingresos: isr.ingresosMes,
    egresos: isr.gastosMes,
    ivaTrasladado: iva.ivaCobrado,
    ivaAcreditable: iva.ivaAcreditable,
    ivaRetenido: iva.ivaRetenido,
    ivaSaldoPrevio: iva.saldoAplicadoTotal,
    ivaDefinitiva: false,
    isrCausado: isr.isrCausado,
    isrRetenciones: isr.isrRetenidoTotal,
    isrCargo: isr.isrCargo,
    ivaPagar: iva.ivaCargo,
    tasaIsr: isr.porcentaje,
    total: totalAPagar(generalTotal, isr.isrCargo, iva.ivaCargo),
    baseGravable: isr.baseGravable,
    baseOperandos: [isr.ingresosAcumulados, isr.gastosAcumulados, isr.depreciacionAcumulada, isr.perdidasFiscales],
    isrPagosPrevios: isr.pagosProvisionales,
    etiquetaRetenido: 'IVA retenido',
  }
}

/**
 * Elige el parser por régimen. Prohibido cruzarlos: el JSON del 626 con el
 * parser del 625 (o al revés) pinta cifras equivocadas, no "—". Los regímenes
 * distintos de 612/625/626 nunca llegan aquí — los bloquea el gate del detalle.
 */
function readResumen(
  calc: DeclarationCalculations | null,
  generalTotal: Money,
  satCode: string | null,
): Resumen {
  if (satCode === REGIMEN_612) return readResumen612(calc, generalTotal)
  return satCode === '626' ? readResumen626(calc, generalTotal) : readResumen625(calc, generalTotal)
}

/* -------------------------------------------------------------------------- */
/*  Estatus → línea de tiempo                                                  */
/* -------------------------------------------------------------------------- */

const PIPELINE = [
  { label: 'Cálculo', Icon: Calculator },
  { label: 'Pre al cliente', Icon: Send },
  { label: 'Aprobada', Icon: CheckCircle2 },
  { label: 'Presentada', Icon: FileCheck2 },
  { label: 'Pagada', Icon: CircleDollarSign },
] as const

type Tone = 'brand' | 'amber' | 'coral'

interface StatusInfo {
  /** Último paso alcanzado (índice en PIPELINE). */
  step: number
  label: string
  tone: Tone
}

// statusCode del listado de declaraciones (`/declarations`, mismo catálogo que
// usa el detalle). Lo que no esté aquí se queda en "Cálculo".
const STATUS_MAP: Record<string, StatusInfo> = {
  PorCalcular: { step: 0, label: 'Por calcular', tone: 'amber' },
  PorRevisar: { step: 0, label: 'Por revisar', tone: 'amber' },
  Calculada: { step: 0, label: 'Calculada', tone: 'amber' },
  IntervencionManual: { step: 0, label: 'En revisión manual', tone: 'amber' },
  NoPresentada: { step: 0, label: 'No presentada', tone: 'coral' },
  EnProceso: { step: 0, label: 'En proceso', tone: 'amber' },
  Reopened: { step: 0, label: 'Reabierta', tone: 'amber' },
  EnRevisionCliente: { step: 1, label: 'En revisión del cliente', tone: 'amber' },
  RebotadaCliente: { step: 1, label: 'Rechazada por el cliente', tone: 'coral' },
  Aprobada: { step: 2, label: 'Aprobada', tone: 'brand' },
  AprobadaCliente: { step: 2, label: 'Aprobada por el cliente', tone: 'brand' },
  PorPresentar: { step: 2, label: 'Por presentar', tone: 'amber' },
  Enviando: { step: 2, label: 'Enviando al SAT', tone: 'amber' },
  Presentada: { step: 3, label: 'Presentada', tone: 'brand' },
  PresentadaManual: { step: 3, label: 'Presentada (manual)', tone: 'brand' },
  PresentadaPrevio: { step: 3, label: 'Presentada previamente', tone: 'brand' },
  PresentadaExterno: { step: 3, label: 'Presentada (SAT)', tone: 'brand' },
  PendientePago: { step: 3, label: 'Presentada no pagada', tone: 'amber' },
  PendienteConciliacion: { step: 3, label: 'En conciliación', tone: 'amber' },
  Pagada: { step: 4, label: 'Pagada', tone: 'brand' },
  Conciliada: { step: 4, label: 'Pagada y conciliada', tone: 'brand' },
}

function readStatus(general: DeclarationGeneral | null): StatusInfo | null {
  if (!general?.statusCode) return null
  const mapped = STATUS_MAP[general.statusCode]
  if (mapped) return mapped
  return { step: 0, label: general.statusDescription || general.statusCode, tone: 'amber' }
}

const TONE_CHIP: Record<Tone, { bg: string; fg: string }> = {
  brand: { bg: 'var(--brand-100)', fg: 'var(--brand-700)' },
  amber: { bg: 'var(--amber-soft)', fg: 'var(--violet-ink)' },
  coral: { bg: 'var(--coral-soft)', fg: 'var(--violet-ink)' },
}

/* -------------------------------------------------------------------------- */
/*  Fechas                                                                     */
/* -------------------------------------------------------------------------- */

const fmtDate = (d: Date) => d.toLocaleDateString('es-MX', { day: 'numeric', month: 'short', year: 'numeric' })

/**
 * Ventana del periodo a partir de `periodValueId` (Catalogs.Period):
 * 101-112 mensual, 201-206 bimestral, 501 anual.
 */
function periodRange(periodValueId: number | null | undefined, year: number): [Date, Date] | null {
  if (!periodValueId || !year) return null
  if (periodValueId >= 101 && periodValueId <= 112) {
    const m = periodValueId - 101
    return [new Date(year, m, 1), new Date(year, m + 1, 0)]
  }
  if (periodValueId >= 201 && periodValueId <= 206) {
    const m = (periodValueId - 201) * 2
    return [new Date(year, m, 1), new Date(year, m + 2, 0)]
  }
  if (periodValueId === 501) return [new Date(year, 0, 1), new Date(year, 11, 31)]
  return null
}

function daysAgo(iso: string | null): number | null {
  if (!iso) return null
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return null
  return Math.max(0, Math.floor((Date.now() - d.getTime()) / 86_400_000))
}

/* -------------------------------------------------------------------------- */
/*  Piezas de UI                                                               */
/* -------------------------------------------------------------------------- */

function Metric({ label, value, hover }: { label: string; value: string; hover?: BreakdownSpec | null }) {
  return (
    <div
      className="flex items-center justify-between gap-3 px-4 py-3 rounded-xl"
      style={{ background: 'var(--card)', border: '1px solid var(--border)' }}
    >
      <span className="text-[13px]" style={{ color: 'var(--ink-700)' }}>
        {label}
      </span>
      <span className="text-[14px] font-extrabold whitespace-nowrap" style={{ ...MONO, color: 'var(--ink-900)' }}>
        <BreakdownTooltip spec={hover}>{value}</BreakdownTooltip>
      </span>
    </div>
  )
}

function Timeline({ step }: { step: number }) {
  return (
    <div
      className="flex items-center gap-1 px-4 py-3 rounded-2xl overflow-x-auto"
      style={{ background: 'var(--card)', border: '1px solid var(--border)' }}
    >
      {PIPELINE.map(({ label, Icon }, i) => {
        const done = i <= step
        return (
          <div key={label} className="flex items-center gap-1 flex-shrink-0">
            {i > 0 && (
              <span
                className="w-6 h-[2px] rounded-full"
                style={{ background: i <= step ? 'var(--brand-500)' : 'var(--border)' }}
              />
            )}
            <div className="flex items-center gap-1.5 pr-1">
              <span
                className="w-6 h-6 rounded-full flex items-center justify-center flex-shrink-0"
                style={{
                  background: done ? 'var(--brand-100)' : 'var(--muted)',
                  color: done ? 'var(--brand-700)' : 'var(--ink-500)',
                  border: `1px solid ${done ? 'var(--brand-200)' : 'var(--border)'}`,
                }}
              >
                <Icon size={13} />
              </span>
              <span
                className="text-[12px] font-bold whitespace-nowrap"
                style={{ color: done ? 'var(--ink-900)' : 'var(--ink-500)' }}
              >
                {label}
              </span>
            </div>
          </div>
        )
      })}
    </div>
  )
}

function StepRow({
  index,
  title,
  formula,
  operands,
  value,
  last,
  info,
  hover,
}: {
  index: number
  title: string
  formula: string
  operands: string
  value: string
  last: boolean
  /** Aviso con ⓘ junto al valor (ej. 626 sin saldo a favor). */
  info?: string
  /** Desglose al pasar el cursor sobre el valor ("cómo se calculó"). */
  hover?: BreakdownSpec | null
}) {
  return (
    <div
      className="flex items-start gap-3 px-5 py-4"
      style={last ? undefined : { borderBottom: '1px solid var(--border)' }}
    >
      <span
        className="w-6 h-6 rounded-lg flex items-center justify-center text-[11px] font-extrabold flex-shrink-0 mt-0.5"
        style={{ background: 'var(--muted)', color: 'var(--ink-500)' }}
      >
        {index}
      </span>
      <div className="flex-1 min-w-0">
        <div className="text-[14px] font-bold" style={{ color: 'var(--ink-900)' }}>
          {title}
        </div>
        <div className="text-[12px] mt-0.5" style={{ color: 'var(--ink-500)' }}>
          {formula}
        </div>
        <div className="text-[12px] mt-0.5" style={{ ...MONO, color: 'var(--ink-500)' }}>
          {operands}
        </div>
      </div>
      <div className="text-[14px] font-extrabold whitespace-nowrap" style={{ ...MONO, color: 'var(--sky)' }}>
        <BreakdownTooltip spec={hover}>{value}</BreakdownTooltip>
        {info && <InfoHint text={info} />}
      </div>
    </div>
  )
}

/* -------------------------------------------------------------------------- */
/*  Tarjeta de resumen                                                        */
/* -------------------------------------------------------------------------- */

interface Props {
  declarationId: number
  general: DeclarationGeneral | null
  periodo: string
  fiscalYear: number
}

export const ResumenDeclaracion = memo(function ResumenDeclaracion({ declarationId, general, periodo, fiscalYear }: Props) {
  // Las dos consultas salen de la caché por declaración: `/calculations` es la misma
  // entrada que usa la pestaña Cálculos, y el conteo (`take=1`, universo combinado) se
  // comparte entre Clasificación y Reporte Cliente. Se invalidan cuando el detalle
  // recarga la declaración (recálculo, reapertura…).
  const calcQ = useDeclarationCalculations(declarationId, false)
  const countQ = useDeclarationInvoiceCount(declarationId, false)
  const calc = calcQ.data ?? null
  const cfdis = countQ.isError ? null : (countQ.data ?? null)
  const loading = calcQ.isPending || countQ.isPending
  const error = calcQ.isError ? calcQ.error.message : null
  const [detalle, setDetalle] = useState(true)

  // Fuente única del régimen: `/calculations` (E3); `/general` solo como fallback.
  const satCode = calc?.regimeSatCode ?? general?.regimeSatCode ?? null
  const generalTotal = general?.totalDeclaration ?? null
  const r = useMemo(() => readResumen(calc, generalTotal, satCode), [calc, generalTotal, satCode])
  const status = readStatus(general)
  const range = periodRange(general?.periodValueId, general?.fiscalYear ?? fiscalYear)
  const presentadaHace = daysAgo(general?.submittedAt ?? null)
  const fmt = (n: number | null) => (n == null ? '—' : money(n))
  const sinIva = calc?.ivaNoAplica === true
  const is626 = satCode === '626'
  const isrJson = (calc?.isr ?? null) as Json | null
  const ivaJson = (calc?.iva ?? null) as Json | null
  // Desgloses del hover. null = sin datos suficientes: se pinta el valor sin subrayado.
  const hoverIngresos = is626 ? ingresosBreakdown626({ iva: ivaJson, ingresos: r.ingresos, cfdis }) : null
  const hoverCausado = is626 ? isrCausadoBreakdown626({ ingresos: r.ingresos, causado: r.isrCausado, isr: isrJson }) : null
  const hoverCargo = isrCargoBreakdown({
    causado: r.isrCausado,
    retenciones: r.isrRetenciones,
    cargo: r.isrCargo,
    pagosPrevios: r.isrPagosPrevios,
    sinSaldoAFavor: r.isrSinSaldoAFavor,
  })
  const ivaAFavor = (r.ivaFavor ?? 0) > 0
  // Numeración de pasos: el 626 agrega "ISR causado" antes del ISR a cargo.
  const conPasoCausado = hoverCausado != null
  const paso = conPasoCausado ? 1 : 0

  if (loading) {
    return (
      <Card>
        <div className="flex items-center gap-2 px-5 py-8 text-[14px]" style={{ color: 'var(--ink-500)' }}>
          <Loader2 size={18} className="animate-spin" /> Cargando resumen…
        </div>
      </Card>
    )
  }

  return (
    <Card>
      <div className="p-5 flex flex-col gap-4">
        {/* Encabezado */}
        <div>
          <h3 className="text-[17px] font-extrabold" style={{ ...DISPLAY, color: 'var(--ink-900)' }}>
            Declaración · {periodo} {general?.fiscalYear ?? fiscalYear}
          </h3>
          <div className="text-[12.5px] mt-0.5" style={{ color: 'var(--ink-500)' }}>
            {cfdis == null ? 'CFDIs del periodo no disponibles' : `${cfdis} CFDIs en el periodo`}
            {range ? ` · ${fmtDate(range[0])} al ${fmtDate(range[1])}` : ''}
          </div>
          {status && (
            <span
              className="inline-flex mt-2 px-3 py-1 rounded-full text-[12px] font-bold"
              style={{ background: TONE_CHIP[status.tone].bg, color: TONE_CHIP[status.tone].fg }}
            >
              {status.label}
            </span>
          )}
        </div>

        {error && (
          <div
            className="text-[13px] font-semibold px-4 py-2.5 rounded-xl"
            style={{ background: 'var(--coral-soft)', color: 'var(--violet-ink)' }}
          >
            {error}
          </div>
        )}

        {/* Cifras del periodo */}
        <div className="grid gap-2.5 sm:grid-cols-2">
          <Metric label="Ingresos del periodo" value={fmt(r.ingresos)} hover={hoverIngresos} />
          <Metric label="Egresos deducibles" value={fmt(r.egresos)} />
          {!sinIva && <Metric label="IVA trasladado" value={fmt(r.ivaTrasladado)} />}
          {!sinIva && <Metric label="IVA acreditable" value={fmt(r.ivaAcreditable)} />}
          <Metric label="ISR calculado" value={fmt(r.isrCargo)} hover={hoverCargo} />
          {!sinIva && (
            <Metric
              label={ivaAFavor ? 'IVA a favor' : 'IVA a pagar'}
              value={fmt(ivaAFavor ? (r.ivaFavor ?? null) : r.ivaPagar)}
            />
          )}
        </div>
        {sinIva && <InlineNotice>{leyendaIvaNoAplicaContador(calc?.ivaNoAplicaActividad)}</InlineNotice>}

        {/* Total */}
        <div>
          <div className="text-[11px] font-bold uppercase tracking-wider" style={{ color: 'var(--ink-500)' }}>
            Total a pagar
          </div>
          <div className="text-[30px] font-extrabold tracking-tight" style={{ ...DISPLAY, color: 'var(--ink-900)' }}>
            {fmt(r.total)}
          </div>
        </div>

        {/* Avance */}
        {status && <Timeline step={status.step} />}

        {(presentadaHace != null || general?.acknowledgmentPdfUrl || general?.paymentLinePdfUrl) && (
          <div className="flex items-center gap-3 flex-wrap">
            {presentadaHace != null && (
              <span className="inline-flex items-center gap-1.5 text-[13px] font-semibold" style={{ color: 'var(--brand-700)' }}>
                <CheckCircle2 size={15} />
                {presentadaHace === 0 ? 'Presentada hoy' : `Presentada hace ${presentadaHace} día${presentadaHace === 1 ? '' : 's'}`}
              </span>
            )}
            {general?.acknowledgmentPdfUrl && (
              <a
                href={general.acknowledgmentPdfUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-[12.5px] font-bold transition hover:opacity-90"
                style={{ background: 'var(--card)', border: '1px solid var(--border-strong)', color: 'var(--foreground)' }}
              >
                <FileText size={14} /> Descargar acuse
              </a>
            )}
            {general?.paymentLinePdfUrl && (
              <a
                href={general.paymentLinePdfUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-[12.5px] font-bold transition hover:opacity-90"
                style={{ background: 'var(--card)', border: '1px solid var(--border-strong)', color: 'var(--foreground)' }}
              >
                <FileText size={14} /> Línea de captura
              </a>
            )}
          </div>
        )}

        {/* Cálculo detallado */}
        <div className="rounded-2xl overflow-hidden" style={{ border: '1px solid var(--border)' }}>
          <button
            onClick={() => setDetalle((v) => !v)}
            className="w-full flex items-center justify-between gap-3 px-5 py-3"
            style={{ background: 'var(--muted)' }}
          >
            <span className="inline-flex items-center gap-2 text-[14px] font-bold" style={{ color: 'var(--ink-900)' }}>
              <Table2 size={15} /> Cálculo detallado
            </span>
            <span className="text-[12.5px] font-semibold" style={{ color: 'var(--sky)' }}>
              {detalle ? 'Ocultar' : 'Ver'}
            </span>
          </button>

          {detalle && (
            <div style={{ background: 'var(--card)' }}>
              <StepRow
                index={1}
                title="Base gravable"
                formula={
                  r.baseGravable !== undefined
                    ? 'Ingresos acumulados − gastos acumulados − depreciación − pérdidas fiscales'
                    : 'Ingresos − Egresos deducibles'
                }
                operands={
                  r.baseOperandos
                    ? r.baseOperandos.map(fmt).join(' − ')
                    : `${fmt(r.ingresos)} − ${fmt(r.egresos)}`
                }
                value={
                  r.baseGravable !== undefined
                    ? fmt(r.baseGravable)
                    : r.ingresos == null && r.egresos == null
                      ? '—'
                      : fmt((r.ingresos ?? 0) - (r.egresos ?? 0))
                }
                last={false}
              />
              {conPasoCausado && (
                <StepRow
                  index={2}
                  title="ISR causado"
                  formula={`Ingresos × tasa del tramo (art. 113-E LISR)${r.tasaIsr != null ? ` · tasa ${percent(r.tasaIsr)}` : ''}`}
                  operands={`${fmt(r.ingresos)} × ${r.tasaIsr != null ? percent(r.tasaIsr) : '—'}`}
                  value={fmt(r.isrCausado)}
                  hover={hoverCausado}
                  last={false}
                />
              )}
              <StepRow
                index={2 + paso}
                title="ISR a cargo"
                formula={`ISR causado${r.isrPagosPrevios !== undefined ? ' − pagos provisionales anteriores' : ''} − retenciones${r.tasaIsr != null ? ` · tasa ${percent(r.tasaIsr)}` : ''}`}
                operands={
                  r.isrPagosPrevios !== undefined
                    ? `${fmt(r.isrCausado)} − ${fmt(r.isrPagosPrevios)} − ${fmt(r.isrRetenciones)}`
                    : `${fmt(r.isrCausado)} − ${fmt(r.isrRetenciones)}`
                }
                value={fmt(r.isrCargo)}
                info={r.isrSinSaldoAFavor ? ISR_626_SIN_SALDO_A_FAVOR : undefined}
                hover={hoverCargo}
                last={false}
              />
              {!sinIva && (
              <StepRow
                index={3 + paso}
                title={r.ivaDefinitiva ? 'IVA a cargo (pago definitivo)' : ivaAFavor ? 'IVA neto (a favor)' : 'IVA neto'}
                formula={ivaFormula(r)}
                operands={ivaOperands(r, fmt)}
                value={fmt(ivaAFavor ? (r.ivaFavor ?? null) : r.ivaPagar)}
                last={false}
              />
              )}
              <StepRow
                index={(sinIva ? 3 : 4) + paso}
                title="Total a pagar"
                formula={sinIva ? 'ISR a cargo' : 'ISR a cargo + IVA a pagar'}
                operands={sinIva ? fmt(r.isrCargo) : `${fmt(r.isrCargo)} + ${fmt(r.ivaPagar)}`}
                value={fmt(r.total)}
                info={is626 && !sinIva ? 'ISR a cargo + IVA a cargo. El IVA a favor no se resta del ISR ni del total.' : undefined}
                last
              />
            </div>
          )}
        </div>
      </div>
    </Card>
  )
})
