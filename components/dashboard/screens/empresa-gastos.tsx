'use client'

import { AlertCircle, Download, HeartHandshake, Loader2, Lock, ShieldAlert, Users } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { getCompanyDeductions } from '@/features/empresa/actions/empleados.action'
import { getCompanyPersons } from '@/features/empresa/actions/getCompanyPersons.action'
import type { CompanyDeductionsSummary, EmpresaError } from '@/features/empresa/types'
import { EmpBtn, Pill, SectionTitle, fmtMxn } from '../empresa/ui'

/** CSV con el mismo corte que la tabla (agrupado, sin personas). Se arma en el cliente con lo ya cargado. */
function downloadCsv(data: CompanyDeductionsSummary) {
  const esc = (s: string) => `"${s.replace(/"/g, '""')}"`
  const lines = ['Categoría,Empleados,Monto deducible,Porcentaje', ...data.categories.map((c) => `${esc(c.name)},${c.employees},${c.amount.toFixed(2)},${c.percent}`)]
  const blob = new Blob([`﻿${lines.join('\n')}`], { type: 'text/csv;charset=utf-8;' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `gastos-deducibles-${data.fiscalYear}.csv`
  document.body.appendChild(a)
  a.click()
  a.remove()
  URL.revokeObjectURL(url)
}

/**
 * Gastos deducibles de los empleados (producto Empleados, spec-vista-empresarial-empleados §6): deducciones
 * personales capturadas en godín, agrupadas por categoría y anónimas. Un segmento con menos de 10 participantes
 * no muestra filas. Claim Empresa.VerGastosDeducibles; un interno con vista de empresa pasa `partnershipId`.
 */
export function EmpresaGastosScreen({ partnershipId, canExport }: { partnershipId?: number; canExport: boolean }) {
  const currentYear = new Date().getFullYear()
  const [data, setData] = useState<CompanyDeductionsSummary | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<EmpresaError | null>(null)
  const [fiscalYear, setFiscalYear] = useState<number | undefined>(undefined)
  const [area, setArea] = useState('')
  const [branch, setBranch] = useState('')
  const [areas, setAreas] = useState<string[]>([])
  const [branches, setBranches] = useState<string[]>([])

  const load = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const res = await getCompanyDeductions({ fiscalYear, area: area || undefined, branch: branch || undefined, partnershipId })
      if (res.success) setData(res.value)
      else setError(res.error)
    } catch (e) {
      console.error('[EmpresaGastosScreen] getCompanyDeductions falló:', e)
      setError({ statusCode: 500, message: 'No pudimos cargar los gastos deducibles. Recarga la página e inténtalo de nuevo.' })
    } finally {
      setLoading(false)
    }
  }, [fiscalYear, area, branch, partnershipId])

  useEffect(() => {
    void load()
  }, [load])

  // Opciones de área y sucursal: las trae la lista de personas (una página basta; vienen sin filtrar).
  useEffect(() => {
    void (async () => {
      const res = await getCompanyPersons({ page: 1, pageSize: 1, partnershipId })
      if (res.success) {
        setAreas(res.value.areas ?? [])
        setBranches(res.value.branches ?? [])
      }
    })()
  }, [partnershipId])

  const year = data?.fiscalYear ?? fiscalYear ?? currentYear
  const yearOptions = [currentYear, currentYear - 1, currentYear - 2]

  const notContracted = error?.errorCode === 'PRODUCTO_NO_CONTRATADO'

  return (
    <div className="flex flex-col gap-4 max-w-full">
      <div className="flex flex-wrap items-center gap-2.5">
        <select value={fiscalYear ?? ''} onChange={(e) => setFiscalYear(e.target.value ? Number(e.target.value) : undefined)} className="emp-select" aria-label="Ejercicio">
          <option value="">Ejercicio vigente</option>
          {yearOptions.map((y) => <option key={y} value={y}>Ejercicio {y}</option>)}
        </select>
        <select value={area} onChange={(e) => setArea(e.target.value)} className="emp-select" aria-label="Área" disabled={areas.length === 0}>
          <option value="">Área (todas)</option>
          {areas.map((a) => <option key={a} value={a}>{a}</option>)}
        </select>
        <select value={branch} onChange={(e) => setBranch(e.target.value)} className="emp-select" aria-label="Sucursal" disabled={branches.length === 0}>
          <option value="">Sucursal (todas)</option>
          {branches.map((b) => <option key={b} value={b}>{b}</option>)}
        </select>
        {data && (
          <span className="text-[12.5px]" style={{ color: 'var(--ink-500)' }}>
            {data.participants} participante{data.participants === 1 ? '' : 's'} con al menos una deducción · ejercicio {year}
          </span>
        )}
        {canExport && data?.sufficient && (
          <div className="ml-auto">
            <EmpBtn kind="ghost" small onClick={() => downloadCsv(data)}><Download size={15} /> Descargar CSV</EmpBtn>
          </div>
        )}
      </div>

      {loading ? (
        <div className="emp-card emp-empty flex items-center justify-center gap-2"><Loader2 size={18} className="animate-spin" /> Cargando gastos deducibles…</div>
      ) : error || !data ? (
        <div className="emp-card emp-empty">
          {notContracted ? <Lock size={28} /> : <AlertCircle size={28} />}
          <div className="max-w-[460px] mx-auto mb-3">
            {notContracted ? 'Esta empresa no tiene contratado el producto Empleados. Esta pantalla muestra las deducciones de los empleados que presentan su anual con Godín.' : (error?.message ?? 'No pudimos cargar los gastos deducibles.')}
          </div>
          {!notContracted && <EmpBtn kind="ghost" small onClick={() => void load()}>Reintentar</EmpBtn>}
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <div className="emp-card" style={{ background: 'var(--emp-surface-2)' }}>
              <div className="emp-kpi-label"><span>Categoría con más empleados</span><span className="emp-kpi-icon"><Users size={15} /></span></div>
              {data.sufficient && data.topByEmployees ? (
                <>
                  <div className="text-[17px] font-extrabold" style={{ color: 'var(--ink-900)' }}>{data.topByEmployees.name}</div>
                  <div className="emp-kpi-foot">{data.topByEmployees.employees} empleados registraron al menos un gasto</div>
                </>
              ) : <div className="emp-kpi-foot">Sin datos suficientes</div>}
            </div>
            <div className="emp-card" style={{ background: 'var(--emp-green-bg)' }}>
              <div className="emp-kpi-label"><span>Categoría con mayor monto</span><span className="emp-kpi-icon"><HeartHandshake size={15} /></span></div>
              {data.sufficient && data.topByAmount ? (
                <>
                  <div className="text-[17px] font-extrabold" style={{ color: 'var(--ink-900)' }}>{data.topByAmount.name}</div>
                  <div className="emp-kpi-foot">{fmtMxn(data.topByAmount.amount)} acumulados en el ejercicio</div>
                </>
              ) : <div className="emp-kpi-foot">Sin datos suficientes</div>}
            </div>
            <div className="emp-card">
              <div className="emp-kpi-label">
                <span>Lista 69-B del SAT</span>
                {data.list69.flaggedInvoices > 0 ? <Pill tone="red">Revisión recomendada</Pill> : <Pill tone="green">Sin hallazgos</Pill>}
              </div>
              <div className="text-[17px] font-extrabold" style={{ color: 'var(--ink-900)' }}>{data.list69.percentInvoices} % de los comprobantes</div>
              <div className="emp-kpi-foot">{data.list69.employeesAffected} de {data.list69.employeesRegistered} empleados con al menos uno. Sin proveedor ni comprobante específico.</div>
            </div>
          </div>

          {!data.sufficient ? (
            <div className="emp-card emp-empty">
              <ShieldAlert size={28} />
              <div className="text-[15px] font-bold mb-1" style={{ color: 'var(--ink-900)' }}>Información no disponible para este segmento</div>
              <p className="m-0 max-w-[460px] mx-auto text-[13px]">Se necesitan al menos 10 participantes con deducciones para mostrar información agrupada. Quita filtros o espera a que más empleados capturen.</p>
            </div>
          ) : (
            <div className="emp-card emp-card-flush">
              <div className="overflow-x-auto">
                <table className="emp-table" style={{ minWidth: 720 }}>
                  <thead>
                    <tr>
                      <th>Categoría</th>
                      <th>Empleados</th>
                      <th>Monto deducible</th>
                      <th style={{ width: '36%' }}>% del total</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.categories.map((c) => (
                      <tr key={c.deductionTypeId}>
                        <td className="font-bold" style={{ color: 'var(--ink-900)' }}>{c.name}</td>
                        <td>{c.employees}</td>
                        <td className="font-bold">{fmtMxn(c.amount)}</td>
                        <td>
                          <div className="flex items-center gap-2">
                            <div className="emp-bar-track flex-1"><div className="emp-bar-fill" style={{ width: `${Math.max(1, c.percent)}%` }} /></div>
                            <span className="text-[12px] font-bold w-10 text-right" style={{ color: 'var(--ink-700)' }}>{c.percent} %</span>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {data.sufficient && data.benefits.length > 0 && (
            <div className="emp-card">
              <SectionTitle sub="Catálogo fijo categoría → beneficio. Son oportunidades a evaluar; el sistema no toma decisiones.">Beneficios que tu empresa puede evaluar</SectionTitle>
              <div className="flex flex-col gap-2">
                {data.benefits.map((b) => (
                  <div key={b.category} className="flex flex-wrap items-center gap-2 text-[13px]">
                    <span className="font-bold" style={{ color: 'var(--ink-900)' }}>{b.employees} con {b.category.toLowerCase()}</span>
                    <span style={{ color: 'var(--ink-400)' }}>→</span>
                    <span style={{ color: 'var(--ink-700)' }}>{b.benefit}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="flex items-start gap-2 text-[12.5px]" style={{ color: 'var(--ink-500)' }}>
            <Lock size={14} className="shrink-0 mt-[1px]" />
            <span>Información agrupada y anónima. El detalle por empleado vive en su expediente, solo si aceptó el aviso de privacidad, y nunca incluye facturas, proveedores ni ingresos.</span>
          </div>
        </>
      )}
    </div>
  )
}
