'use client'

import { Loader2 } from 'lucide-react'
import { memo, useCallback, useMemo, useState } from 'react'
import { useDeclarationCalculations } from '@/features/declarations/hooks/useDeclarationQueries'
import { DISPLAY, MONO } from '../constants'
import { Card } from '../ui'
import { type Json, money, percent, pick, subObject, toNumber } from './calc-read'
import { Calculos612 } from './calculos-612'
import { type BreakdownSpec, BreakdownTooltip } from './calc-breakdown'
import {
  ISR_626_SIN_SALDO_A_FAVOR,
  InfoHint,
  isrCargoBreakdown,
  isrCausadoBreakdown626,
  readIsr626,
} from './isr-626'
import { REGIMEN_612 } from './parts-612'

/* -------------------------------------------------------------------------- */
/*  Definición de filas                                                        */
/* -------------------------------------------------------------------------- */

interface RowSpec {
  /** Identificador estable para el estado de los campos editables. */
  id: string
  label: string
  /** Nombres posibles de la llave en el JSON del backend. */
  keys: string[]
  kind?: 'money' | 'percent'
  /** Se captura a mano (el cálculo no lo determina). */
  editable?: boolean
  /** Renglón de cierre del panel (se destaca). */
  total?: boolean
  /** Valor calculado a partir del JSON, en vez de leer `keys` (ej. 626: ISR a cargo neteado). */
  derive?: (data: Json | null) => number | null
  /** Aviso con ⓘ junto al valor; null/undefined = sin aviso. */
  note?: (data: Json | null) => string | null
  /** Desglose al pasar el cursor sobre el valor ("cómo se calculó"); null = sin hover. */
  hover?: (data: Json | null) => BreakdownSpec | null
}

// Los ingresos vienen en `iva` (REQ-005 C-2). La fusión con los de la raíz de `isr`
// (mergeIvaData) queda para declaraciones calculadas antes de ese cambio.
const IVA_ROWS: RowSpec[] = [
  { id: 'iva-int', label: 'Ingresos mediante intermediarios', keys: ['totalForIntermediaries'] },
  { id: 'iva-usr', label: 'Ingresos mediante usuario', keys: ['totalForUsers'] },
  { id: 'iva-tot', label: 'Ingresos totales', keys: ['totalIncomes'] },
  { id: 'iva-tasa', label: 'Tasa', keys: ['optionIva.porcentage'], kind: 'percent' },
  { id: 'iva-causado', label: 'IVA causado', keys: ['ivaCaused'] },
  { id: 'iva-gastos', label: 'IVA gastos (acreditable)', keys: ['ivaExpenseTotal'] },
  { id: 'iva-ret', label: 'Retenciones de IVA por plataforma tecnológica', keys: ['retentionPlataform'], editable: true },
  { id: 'iva-periodo', label: 'IVA del periodo a declarar', keys: ['ivaToDeclared'] },
  { id: 'iva-ant', label: 'IVA a acreditar de periodos anteriores', keys: ['ivaPeriodsPrevius'], editable: true },
  { id: 'iva-cargo', label: 'IVA a cargo', keys: ['totalIva'] },
]

interface IsrTab {
  label: string
  /** Nombres posibles del sub-objeto dentro del JSON de ISR. */
  section: string[]
  rows: RowSpec[]
}

/** Cierre común a los tres regímenes: totales, tasa, causado, retenciones. */
const TOTALS_ROWS: RowSpec[] = [
  { id: 'tot', label: 'Ingresos totales', keys: ['totalService'] },
  { id: 'tasa', label: 'Tasa', keys: ['ISR.porcentage'], kind: 'percent' },
  { id: 'causado', label: 'ISR causado', keys: ['ISR.isrCaused'] },
  { id: 'ret', label: 'Retenciones por plataformas tecnológicas', keys: ['totalRetained'], editable: true },
  { id: 'cargo', label: 'ISR a cargo', keys: ['totalIsr'] },
]

/**
 * Cierre de cada servicio del IVA definitivo (625, pago definitivo): sin acreditamiento. Filas,
 * nombres y orden son los del formato del área contable ("Calculo 625 modalidad definitiva",
 * hoja "modalidad definitiva", sección IVA). No se agregan renglones que el formato no tiene:
 * "Total del servicio" (`totalService`) repetía los ingresos, y no hay totales del periodo.
 */
const IVA_DEFINITIVA_CLOSING_ROWS: RowSpec[] = [
  { id: 'def-tasa', label: 'Tasa %', keys: ['optionIva.porcentage'], kind: 'percent' },
  { id: 'def-iva', label: 'IVA a cargo', keys: ['totalIva'], total: true },
]

const DEF_TOTAL_MES: RowSpec = { id: 'def-tot', label: 'Ingresos totales del mes', keys: ['totalForUsers'] }

// Mismos tres servicios y mismo orden que ISR_TABS, para que el índice de
// pestaña (isrTab) sirva igual en ambas tarjetas.
const IVA_DEFINITIVA_TABS: IsrTab[] = [
  {
    label: 'Servicio terrestre',
    section: ['serviceGround'],
    rows: [
      { id: 'def-ter-pas', label: 'Ingresos obtenidos directamente del usuario por servicios terrestres de pasajeros', keys: ['totalPassengersForUsers'] },
      { id: 'def-ter-bie', label: 'Ingresos obtenidos directamente del usuario por entrega de bienes', keys: ['totalDealerForUsers'] },
      { ...DEF_TOTAL_MES, id: 'ter-def-tot' },
      ...IVA_DEFINITIVA_CLOSING_ROWS.map((r) => ({ ...r, id: `ter-${r.id}` })),
    ],
  },
  {
    label: 'Servicio hospedaje',
    section: ['serviceLodging'],
    // El formato no tiene renglón de total para hospedaje: un solo concepto de ingreso.
    rows: [
      { id: 'def-hos-usr', label: 'Ingresos obtenidos directamente del usuario', keys: ['totalForUsers'] },
      ...IVA_DEFINITIVA_CLOSING_ROWS.map((r) => ({ ...r, id: `hos-${r.id}` })),
    ],
  },
  {
    label: 'Enajenación y prestación servicios',
    section: ['serviceAlienation'],
    rows: [
      { id: 'def-ena-ena', label: 'Ingresos obtenidos directamente del usuario por enajenación de bienes', keys: ['totalAlienationForUsers'] },
      { id: 'def-ena-ser', label: 'Ingresos obtenidos directamente del usuario por prestación de servicios', keys: ['totalLendingForUsers'] },
      { ...DEF_TOTAL_MES, id: 'ena-def-tot' },
      ...IVA_DEFINITIVA_CLOSING_ROWS.map((r) => ({ ...r, id: `ena-${r.id}` })),
    ],
  },
]

const ISR_TABS: IsrTab[] = [
  {
    label: 'Servicio terrestre',
    section: ['serviceGround'],
    rows: [
      { id: 'ter-int-pas', label: 'Ingresos intermediarios servicio de pasajeros', keys: ['totalPassengerPlataform'], editable: true },
      { id: 'ter-int-bie', label: 'Ingresos intermediarios entrega bienes', keys: ['totalDealerPlataform'], editable: true },
      { id: 'ter-dir-pas', label: 'Ingresos directos servicio de pasajeros', keys: ['subtotalServicePassengersClasified'] },
      { id: 'ter-dir-bie', label: 'Ingresos directos entrega bienes', keys: ['subtotalServiceDealerClasified'] },
      ...TOTALS_ROWS.map((r) => ({ ...r, id: `ter-${r.id}` })),
    ],
  },
  {
    label: 'Servicio hospedaje',
    section: ['serviceLodging'],
    rows: [
      { id: 'hos-int', label: 'Ingresos mediante intermediarios', keys: ['totalLodgingPlataform'], editable: true },
      { id: 'hos-dir', label: 'Ingresos directos del usuario', keys: ['subtotalServiceLodgingClasified'] },
      ...TOTALS_ROWS.map((r) => ({ ...r, id: `hos-${r.id}` })),
    ],
  },
  {
    label: 'Enajenación y prestación servicios',
    section: ['serviceAlienation'],
    rows: [
      { id: 'ena-int-ena', label: 'Ingresos intermediarios por enajenación', keys: ['totalAlienationPlataform'], editable: true },
      { id: 'ena-int-ser', label: 'Ingresos intermediarios por servicios', keys: ['totalLendingPlataform'], editable: true },
      { id: 'ena-dir-ena', label: 'Ingresos directos por enajenación', keys: ['subtotalServiceAlineationClasified'] },
      { id: 'ena-dir-ser', label: 'Ingresos directos por servicios', keys: ['subtotalServiceLendingClasified'] },
      ...TOTALS_ROWS.map((r) => ({ ...r, id: `ena-${r.id}` })),
    ],
  },
]

/* -------------------------------------------------------------------------- */
/*  Régimen 626 (RESICO) — forma propia del JSON, nada que ver con la del 625   */
/* -------------------------------------------------------------------------- */

const IVA_626_ROWS: RowSpec[] = [
  { id: 'r626-iva-16', label: 'Ingresos gravados al 16%', keys: ['subtotalIncome16'] },
  { id: 'r626-iva-0', label: 'Ingresos tasa 0%', keys: ['subtotalIncome0'] },
  { id: 'r626-iva-ex', label: 'Ingresos exentos', keys: ['subtotalIncomeExento'] },
  { id: 'r626-iva-tras', label: 'IVA trasladado', keys: ['totalTaxe16'] },
  { id: 'r626-iva-acr', label: 'IVA acreditable', keys: ['totalIvaCreditable'] },
  { id: 'r626-iva-ret', label: 'IVA retenido', keys: ['totalIvaRetained'] },
  { id: 'r626-iva-prev', label: 'IVA a acreditar de periodos anteriores', keys: ['IVAMonthsPrev'] },
  { id: 'r626-iva-sub', label: 'Subtotal de IVA', keys: ['subtotalIVA'] },
  { id: 'r626-iva-tot', label: 'IVA del periodo a cargo', keys: ['totalIVA'], total: true },
]

/** Ingresos y tarifa. Los gastos van aparte: en RESICO normalmente no existen. */
const ISR_626_INCOME_ROWS: RowSpec[] = [
  { id: 'r626-isr-ing', label: 'Ingresos del periodo', keys: ['incomesSubtotalAutorized'] },
  { id: 'r626-isr-acum', label: 'Ingresos acumulados', keys: ['incomesAccumulatedsTotal'] },
]

const ISR_626_EXPENSE_ROWS: RowSpec[] = [
  { id: 'r626-isr-gas', label: 'Gastos del periodo', keys: ['expensesSubtotalAutorized'] },
  { id: 'r626-isr-gas-acum', label: 'Gastos acumulados', keys: ['expensesAccumulatedsTotal'] },
]

const ISR_626_TAX_ROWS: RowSpec[] = [
  { id: 'r626-isr-li', label: 'Límite inferior', keys: ['ISR.lowerLimit'] },
  { id: 'r626-isr-ls', label: 'Límite superior', keys: ['ISR.upperLimit'] },
  { id: 'r626-isr-tasa', label: 'Tasa', keys: ['ISR.porcentage'], kind: 'percent' },
  {
    id: 'r626-isr-cau',
    label: 'ISR causado',
    keys: ['ISR.taxeBeforeRetentions'],
    hover: (data) =>
      isrCausadoBreakdown626({
        ingresos: toNumber(pick(data, ['incomesSubtotalAutorized'])),
        causado: toNumber(pick(data, ['ISR.taxeBeforeRetentions'])),
        isr: data,
      }),
  },
  { id: 'r626-isr-ret', label: 'Retenciones de ISR', keys: ['ISR.isrRetentions'] },
  {
    id: 'r626-isr-cargo',
    label: 'ISR a cargo',
    keys: ['ISR.retentionToPay'],
    total: true,
    // RESICO: nunca a favor. Las filas viejas guardaron abs(causado − retenido) en retentionToPay.
    derive: (data) => readIsr626(data).cargo,
    note: (data) => (readIsr626(data).sinSaldoAFavor ? ISR_626_SIN_SALDO_A_FAVOR : null),
    hover: (data) => isrCargoBreakdown(readIsr626(data)),
  },
]

/**
 * En RESICO no hay deducciones autorizadas por gasto: los renglones de gastos
 * solo se pintan si el motor devolvió algo distinto de cero, para no inventar
 * filas en ceros.
 */
function isr626Rows(isr: Json | null): RowSpec[] {
  const gastos =
    (toNumber(pick(isr, ['expensesSubtotalAutorized'])) ?? 0) +
    (toNumber(pick(isr, ['expensesAccumulatedsTotal'])) ?? 0)
  return [
    ...ISR_626_INCOME_ROWS,
    ...(gastos > 0 ? ISR_626_EXPENSE_ROWS : []),
    ...ISR_626_TAX_ROWS,
  ]
}

/* -------------------------------------------------------------------------- */
/*  Piezas de UI                                                               */
/* -------------------------------------------------------------------------- */

function PanelHeader({ title, subtitle }: { title: string; subtitle?: string | null }) {
  return (
    <div
      className="px-5 py-3.5"
      style={{ background: 'var(--muted)', borderBottom: '1px solid var(--border)' }}
    >
      <h3 className="text-[15px] font-extrabold" style={{ ...DISPLAY, color: 'var(--ink-900)' }}>
        {title}
      </h3>
      {subtitle && (
        <div className="text-[12px] font-semibold mt-0.5" style={{ color: 'var(--ink-500)' }}>
          {subtitle}
        </div>
      )}
    </div>
  )
}

function ValueRow({
  label,
  value,
  editable,
  draft,
  onDraftChange,
  last,
  total,
  info,
  hover,
}: {
  label: string
  value: string
  editable?: boolean
  draft?: string
  onDraftChange?: (v: string) => void
  last: boolean
  total?: boolean
  info?: string | null
  hover?: BreakdownSpec | null
}) {
  return (
    <div
      className="flex items-center gap-4 px-5 py-3"
      style={{
        ...(last ? {} : { borderBottom: '1px solid var(--border)' }),
        ...(total ? { background: 'var(--muted)' } : {}),
      }}
    >
      <div
        className={`flex-1 min-w-0 text-[13px] leading-snug ${total ? 'font-extrabold' : ''}`}
        style={{ color: total ? 'var(--ink-900)' : 'var(--ink-700)' }}
      >
        {label}
      </div>
      {editable ? (
        <div className="relative w-[190px] flex-shrink-0">
          <span
            className="absolute left-3 top-1/2 -translate-y-1/2 text-[12.5px] font-semibold"
            style={{ color: 'var(--ink-500)' }}
          >
            $
          </span>
          <input
            inputMode="decimal"
            value={draft ?? ''}
            onChange={(e) => onDraftChange?.(e.target.value)}
            placeholder="0"
            className="w-full pl-7 pr-3 py-2 rounded-lg text-[13px] text-right outline-none focus:ring-2"
            style={{
              ...MONO,
              background: 'var(--input)',
              border: '1px solid var(--border)',
              color: 'var(--foreground)',
            }}
          />
        </div>
      ) : (
        <div
          className="text-[13.5px] font-bold text-right flex-shrink-0 w-[190px]"
          style={{ ...MONO, color: 'var(--ink-900)' }}
        >
          <BreakdownTooltip spec={hover}>{value}</BreakdownTooltip>
          {info && <InfoHint text={info} />}
        </div>
      )}
    </div>
  )
}

/** Selector de servicio (terrestre/hospedaje/enajenación), reusado por ISR y por IVA definitivo. */
function ServiceTabBar({
  tabs,
  active,
  onChange,
}: {
  tabs: { label: string }[]
  active: number
  onChange: (i: number) => void
}) {
  return (
    <div className="flex gap-1 px-3 pt-3 pb-0 overflow-x-auto" style={{ borderBottom: '1px solid var(--border)' }}>
      {tabs.map((t, i) => (
        <button
          key={t.label}
          onClick={() => onChange(i)}
          className="whitespace-nowrap px-3.5 py-2 rounded-t-lg text-[12.5px] font-bold transition"
          style={
            i === active
              ? {
                  background: 'var(--card)',
                  color: 'var(--ink-900)',
                  border: '1px solid var(--border)',
                  borderBottom: '1px solid var(--card)',
                  marginBottom: '-1px',
                }
              : { background: 'transparent', color: 'var(--sky)' }
          }
        >
          {t.label}
        </button>
      ))}
    </div>
  )
}

const RowList = memo(function RowList({
  rows,
  data,
  drafts,
  setDraft,
  readOnly,
}: {
  rows: RowSpec[]
  data: Json | null
  drafts: Record<string, string>
  setDraft: (id: string, v: string) => void
  readOnly?: boolean
}) {
  // La lectura tolerante (`pick`) solo se rehace cuando cambian las filas o el JSON,
  // no en cada tecla de un borrador.
  const values = useMemo(
    () =>
      rows.map((row) => {
        const raw = row.derive ? row.derive(data) : toNumber(pick(data, row.keys))
        const value = raw == null ? '—' : row.kind === 'percent' ? percent(raw) : money(raw)
        return { raw, value, info: row.note?.(data) ?? null, hover: row.hover?.(data) ?? null }
      }),
    [rows, data],
  )

  return (
    <div>
      {rows.map((row, i) => {
        const { raw, value, info, hover } = values[i]
        return (
          <ValueRow
            key={row.id}
            label={row.label}
            value={value}
            info={info}
            hover={hover}
            editable={row.editable && !readOnly}
            draft={drafts[row.id] ?? (raw != null ? String(raw) : '')}
            onDraftChange={(v) => setDraft(row.id, v)}
            last={i === rows.length - 1}
            total={row.total}
          />
        )
      })}
    </div>
  )
})

/* -------------------------------------------------------------------------- */
/*  Tab principal                                                              */
/* -------------------------------------------------------------------------- */

export const CalculosTab = memo(function CalculosTab({
  declarationId,
  readOnly,
  regimeSatCode,
  rfc = '',
  consulta = false,
}: {
  declarationId: number
  readOnly?: boolean
  /** 612: para cruzar los saldos aplicados y las depreciaciones con su origen. */
  rfc?: string
  /** Fallback de `/general` mientras `/calculations` no responde. */
  regimeSatCode?: string | null
  /** true = perfil de solo consulta: usa la ruta espejo bajo Contador.ConsultaDeclaraciones. */
  consulta?: boolean
}) {
  // Misma entrada de caché que Clasificación y Reporte Cliente; se invalida cuando el
  // detalle recarga la declaración (recálculo, reapertura…).
  const calcQ = useDeclarationCalculations(declarationId, consulta)
  const calc = calcQ.data ?? null
  const loading = calcQ.isPending
  // El back responde DECLARATION_NOT_FOUND cuando no hay DeclarationSummary: la declaración
  // existe pero nunca se ha calculado. No es un error del enlace.
  const sinCalculos = calcQ.isError && calcQ.error.code === 'DECLARATION_NOT_FOUND'
  const error = calcQ.isError && !sinCalculos ? calcQ.error.message : null
  const [isrTab, setIsrTab] = useState(0)
  const [drafts, setDrafts] = useState<Record<string, string>>({})

  const setDraft = useCallback((id: string, v: string) => setDrafts((prev) => ({ ...prev, [id]: v })), [])

  const iva = (calc?.iva ?? null) as Json | null
  const isr = (calc?.isr ?? null) as Json | null
  // Fuente única del régimen: `/calculations` (E3). `general.regimeSatCode` solo
  // entra como fallback si el backend todavía no devuelve el campo.
  const satCode = calc?.regimeSatCode ?? regimeSatCode ?? null
  const is626 = satCode === '626'
  const is612 = satCode === REGIMEN_612
  const rawMonth = pick(isr, ['nameMonth'])
  const nameMonth = typeof rawMonth === 'string' && rawMonth.trim() ? rawMonth : null
  const activeIsr = ISR_TABS[isrTab]
  const isrSection = useMemo(() => subObject(isr, activeIsr.section), [isr, activeIsr])

  // El back guarda `ivaModality`/`ivaDefinitiva` DENTRO de `iva`. Cualquier valor
  // distinto de "definitiva" (incluida su ausencia, declaraciones ya guardadas)
  // cae al provisional de siempre: es el default seguro.
  const ivaModality = pick(iva, ['ivaModality'])
  const isIvaDefinitiva = typeof ivaModality === 'string' && ivaModality.trim().toLowerCase() === 'definitiva'
  const ivaDefinitivaRaw = pick(iva, ['ivaDefinitiva'])
  const ivaDefinitiva =
    ivaDefinitivaRaw && typeof ivaDefinitivaRaw === 'object' && !Array.isArray(ivaDefinitivaRaw)
      ? (ivaDefinitivaRaw as Json)
      : null
  const activeIvaDefinitiva = IVA_DEFINITIVA_TABS[isrTab]
  const ivaDefinitivaSection = useMemo(
    () => subObject(ivaDefinitiva, activeIvaDefinitiva.section),
    [ivaDefinitiva, activeIvaDefinitiva],
  )

  // Los ingresos vienen en `iva` (REQ-005 C-2). Se fusionan con los de la raíz de `isr`
  // (totalIncomes / totalForIntermediaries / totalForUsers) solo para declaraciones
  // calculadas antes del cambio.
  const ivaData = useMemo<Json | null>(() => {
    if (!iva && !isr) return null
    return {
      totalIncomes: isr?.totalIncomes ?? null,
      totalForIntermediaries: isr?.totalForIntermediaries ?? null,
      totalForUsers: isr?.totalForUsers ?? null,
      ...(iva ?? {}),
    }
  }, [iva, isr])

  const isr626 = useMemo(() => (is626 ? isr626Rows(isr) : []), [is626, isr])

  if (loading) {
    return (
      <Card>
        <div className="flex items-center gap-2 px-5 py-8 text-[14px]" style={{ color: 'var(--ink-500)' }}>
          <Loader2 size={18} className="animate-spin" /> Cargando cálculos…
        </div>
      </Card>
    )
  }

  if (sinCalculos) {
    return (
      <Card>
        <div className="px-5 py-6">
          <div
            className="rounded-2xl px-4 py-3 text-[13px]"
            style={{ background: 'var(--amber-soft)', color: 'var(--violet-ink)', border: '1px solid var(--border)' }}
          >
            <div className="font-semibold">Esta declaración todavía no tiene cálculos.</div>
            <div className="mt-1">
              {readOnly || consulta
                ? 'Se generan cuando el contador la recalcula.'
                : 'Usa Recalcular para clasificar sus comprobantes y generar los cálculos.'}
            </div>
          </div>
        </div>
      </Card>
    )
  }

  if (error) {
    return (
      <Card>
        <div className="px-5 py-6">
          <div
            className="text-[13px] font-semibold px-4 py-2.5 rounded-xl"
            style={{ background: 'var(--coral-soft)', color: 'var(--violet-ink)' }}
          >
            {error}
          </div>
        </div>
      </Card>
    )
  }

  const sinDatos = !iva && !isr

  return (
    <div className="flex flex-col gap-4">
      {sinDatos && (
        <div
          className="rounded-2xl px-4 py-3 text-[13px]"
          style={{ background: 'var(--amber-soft)', color: 'var(--violet-ink)', border: '1px solid var(--border)' }}
        >
          Esta declaración todavía no tiene cálculos guardados. Las cifras aparecerán en cuanto el motor de
          cálculo los persista.
        </div>
      )}

      {is612 ? (
        <Calculos612
          calc={calc}
          declarationId={declarationId}
          rfc={rfc}
          nameMonth={nameMonth}
          consulta={consulta || Boolean(readOnly)}
        />
      ) : is626 ? (
        <div className="grid gap-4 lg:grid-cols-2 items-start">
          {/* IVA · RESICO (626). Vista de solo lectura en esta iteración. */}
          <Card>
            <PanelHeader title="IVA" subtitle={nameMonth} />
            <RowList rows={IVA_626_ROWS} data={iva} drafts={drafts} setDraft={setDraft} readOnly />
          </Card>

          {/* ISR · RESICO (626): tarifa única, sin las sub-tabs del 625. */}
          <Card>
            <PanelHeader title="ISR" subtitle={nameMonth} />
            <RowList rows={isr626} data={isr} drafts={drafts} setDraft={setDraft} readOnly />
          </Card>
        </div>
      ) : (
      <div className="grid gap-4 lg:grid-cols-2 items-start">
        {/* IVA: definitivo si `ivaModality === "definitiva"`, si no el provisional de siempre. */}
        {isIvaDefinitiva ? (
          <Card>
            <PanelHeader title="IVA" subtitle="Pago definitivo" />
            <ServiceTabBar tabs={IVA_DEFINITIVA_TABS} active={isrTab} onChange={setIsrTab} />
            <RowList rows={activeIvaDefinitiva.rows} data={ivaDefinitivaSection} drafts={drafts} setDraft={setDraft} readOnly />
          </Card>
        ) : (
          <Card>
            <PanelHeader title="IVA" />
            <RowList rows={IVA_ROWS} data={ivaData} drafts={drafts} setDraft={setDraft} readOnly={readOnly} />
          </Card>
        )}

        {/* ISR con pestañas por régimen */}
        <Card>
          <PanelHeader title="ISR" />
          <ServiceTabBar tabs={ISR_TABS} active={isrTab} onChange={setIsrTab} />
          <RowList rows={activeIsr.rows} data={isrSection} drafts={drafts} setDraft={setDraft} readOnly={readOnly} />
        </Card>
      </div>
      )}
    </div>
  )
})
