'use client'

import { Loader2 } from 'lucide-react'
import { memo, useEffect, useState } from 'react'
import { Modal } from '@/components/dashboard/modal'
import { getInvoiceComplement } from '@/features/operations/actions/getInvoiceComplement.action'
import type {
  FuelWalletDetail,
  IneDetail,
  InvoiceComplement,
  InvoiceComplementDetail,
  NominaDetail,
} from '@/features/operations/types'
import { MONO } from '../constants'

/* -------------------------------------------------------------------------- */
/*  Formato                                                                   */
/* -------------------------------------------------------------------------- */

const toNumber = (v: number | string | null | undefined) => {
  const n = typeof v === 'string' ? Number(v) : v
  return n != null && Number.isFinite(n) ? n : 0
}

const money = (v: number | string | null | undefined) =>
  toNumber(v).toLocaleString('es-MX', { style: 'currency', currency: 'MXN', minimumFractionDigits: 2 })

const liters = (v: number | string | null | undefined) =>
  toNumber(v).toLocaleString('es-MX', { minimumFractionDigits: 3, maximumFractionDigits: 3 })

const percent = (v: number | string | null | undefined) =>
  `${(toNumber(v) * 100).toLocaleString('es-MX', { maximumFractionDigits: 2 })}%`

const dateTime = (iso: string) => {
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return '—'
  return d.toLocaleString('es-MX', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' })
}

const dateOnly = (iso: string) => {
  const d = new Date(`${iso}T00:00:00`)
  if (Number.isNaN(d.getTime())) return '—'
  return d.toLocaleDateString('es-MX', { day: '2-digit', month: 'short', year: 'numeric' })
}

/* -------------------------------------------------------------------------- */
/*  Celda de la tabla: un chip por complemento                                */
/* -------------------------------------------------------------------------- */

const STATUS_STYLE: Record<InvoiceComplement['status'], { bg: string; fg: string; hint: string }> = {
  processed: { bg: 'var(--violet-soft)', fg: 'var(--violet)', hint: 'Datos leídos del XML' },
  unsupported: { bg: 'var(--ink-50)', fg: 'var(--ink-700)', hint: 'Viene en el XML; aún no se muestra su detalle' },
  failed: { bg: 'var(--coral-soft)', fg: 'var(--violet-ink)', hint: 'Viene en el XML pero no se pudo leer' },
}

/**
 * Complementos que trae el XML del comprobante. Los que ya se deserializan (`hasDetail`) abren un modal
 * con lo leído; el resto son solo informativos. Sin complementos conocidos no pinta nada (puede ser una
 * factura anterior al registro de complementos).
 */
export const ComplementosCell = memo(function ComplementosCell({
  complements,
  declarationId,
  invoiceId,
  consulta,
}: {
  complements?: InvoiceComplement[] | null
  declarationId: number
  invoiceId: number
  consulta: boolean
}) {
  const [open, setOpen] = useState<InvoiceComplement | null>(null)
  const list = complements ?? []

  if (list.length === 0) return <span style={{ color: 'var(--ink-500)' }}>—</span>

  return (
    <>
      <div className="flex flex-wrap gap-1 max-w-[220px]">
        {list.map((c) => {
          const style = STATUS_STYLE[c.status]
          const label = c.count > 1 ? `${c.name} ×${c.count}` : c.name
          const common = {
            className: 'inline-flex px-2 py-0.5 rounded-md text-[11px] font-bold',
            style: { background: style.bg, color: style.fg },
            title: c.hasDetail ? 'Ver lo que leímos de este complemento' : style.hint,
          }
          return c.hasDetail ? (
            <button
              key={c.typeId}
              type="button"
              onClick={() => setOpen(c)}
              {...common}
              className={`${common.className} text-left underline decoration-dotted underline-offset-2 hover:brightness-95`}
            >
              {label}
            </button>
          ) : (
            <span key={c.typeId} {...common}>
              {label}
            </span>
          )
        })}
      </div>
      {open && (
        <ComplementoDetalleModal
          complement={open}
          declarationId={declarationId}
          invoiceId={invoiceId}
          consulta={consulta}
          onClose={() => setOpen(null)}
        />
      )}
    </>
  )
})

/* -------------------------------------------------------------------------- */
/*  Modal                                                                     */
/* -------------------------------------------------------------------------- */

function ComplementoDetalleModal({
  complement,
  declarationId,
  invoiceId,
  consulta,
  onClose,
}: {
  complement: InvoiceComplement
  declarationId: number
  invoiceId: number
  consulta: boolean
  onClose: () => void
}) {
  const [detail, setDetail] = useState<InvoiceComplementDetail | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    void (async () => {
      const res = await getInvoiceComplement({ declarationId, invoiceId, typeCode: complement.code, consulta })
      if (cancelled) return
      if (res.success) setDetail(res.value)
      else setError(res.error.message || 'No pudimos cargar el complemento.')
    })()
    return () => {
      cancelled = true
    }
  }, [declarationId, invoiceId, complement.code, consulta])

  return (
    <Modal isOpen onClose={onClose} title={complement.name} subtitle="Datos leídos del XML del comprobante" maxWidth={920}>
      {!detail && !error && (
        <div className="flex items-center gap-2 py-8 justify-center" style={{ color: 'var(--ink-500)' }}>
          <Loader2 size={16} className="animate-spin" /> Cargando…
        </div>
      )}
      {error && (
        <div role="alert" className="rounded-lg px-3 py-2 text-[13px]" style={{ background: 'var(--coral-soft)', color: 'var(--violet-ink)' }}>
          {error}
        </div>
      )}
      {detail?.fuelWallet && <FuelWalletView data={detail.fuelWallet} />}
      {detail?.nomina && <NominaView data={detail.nomina} />}
      {detail?.ine && <IneView data={detail.ine} />}
    </Modal>
  )
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex flex-col gap-0.5 min-w-[120px]">
      <span className="text-[11px] font-semibold uppercase tracking-wide" style={{ color: 'var(--ink-500)' }}>
        {label}
      </span>
      <span className="text-[13px] font-semibold" style={{ color: 'var(--ink-900)' }}>
        {children}
      </span>
    </div>
  )
}

const TH = 'px-2.5 py-2 text-left font-extrabold whitespace-nowrap text-[11.5px]'
const TD = 'px-2.5 py-2 align-top text-[12.5px]'

function FuelWalletView({ data }: { data: FuelWalletDetail }) {
  const taxTotal = data.items.reduce((s, i) => s + i.taxes.reduce((t, x) => t + toNumber(x.amount), 0), 0)
  const litersTotal = data.items.reduce((s, i) => s + toNumber(i.quantity), 0)

  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap gap-x-8 gap-y-3">
        <Field label="Cuenta">{data.accountNumber}</Field>
        <Field label="Operación">{data.operationType}</Field>
        <Field label="Versión">{data.version}</Field>
        <Field label="Litros">{liters(litersTotal)}</Field>
        <Field label="Subtotal">{money(data.subTotal)}</Field>
        <Field label="Impuestos">{money(taxTotal)}</Field>
        <Field label="Total consumo">{money(data.total)}</Field>
      </div>

      <section>
        <h3 className="text-[13px] font-extrabold mb-2" style={{ color: 'var(--ink-900)' }}>
          Por monedero ({data.wallets.length})
        </h3>
        <div className="overflow-x-auto rounded-lg border" style={{ borderColor: 'var(--border)' }}>
          <table className="w-full">
            <thead style={{ background: 'var(--card)', color: 'var(--ink-700)' }}>
              <tr>
                <th className={TH}>Monedero</th>
                <th className={`${TH} text-right`}>Operaciones</th>
                <th className={`${TH} text-right`}>Litros</th>
                <th className={`${TH} text-right`}>Consumo</th>
                <th className={`${TH} text-right`}>Impuestos</th>
              </tr>
            </thead>
            <tbody>
              {data.wallets.map((w) => (
                <tr key={w.identifier} style={{ borderTop: '1px solid var(--border)' }}>
                  <td className={TD} style={MONO}>{w.identifier}</td>
                  <td className={`${TD} text-right`}>{w.operations}</td>
                  <td className={`${TD} text-right`} style={MONO}>{liters(w.quantity)}</td>
                  <td className={`${TD} text-right`} style={MONO}>{money(w.amount)}</td>
                  <td className={`${TD} text-right`} style={MONO}>{money(w.taxes)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <section>
        <h3 className="text-[13px] font-extrabold mb-2" style={{ color: 'var(--ink-900)' }}>
          Consumos ({data.items.length})
        </h3>
        <div className="overflow-auto rounded-lg border max-h-[360px]" style={{ borderColor: 'var(--border)' }}>
          <table className="w-full">
            <thead className="sticky top-0" style={{ background: 'var(--card)', color: 'var(--ink-700)' }}>
              <tr>
                <th className={TH}>Fecha</th>
                <th className={TH}>Monedero</th>
                <th className={TH}>Estación</th>
                <th className={TH}>Combustible</th>
                <th className={`${TH} text-right`}>Litros</th>
                <th className={`${TH} text-right`}>Precio</th>
                <th className={`${TH} text-right`}>Importe</th>
                <th className={`${TH} text-right`}>Impuesto</th>
              </tr>
            </thead>
            <tbody>
              {data.items.map((i, idx) => (
                <tr key={`${i.identifier}-${i.operationNumber}-${idx}`} style={{ borderTop: '1px solid var(--border)' }}>
                  <td className={`${TD} whitespace-nowrap`}>{dateTime(i.operationDate)}</td>
                  <td className={TD} style={MONO}>{i.identifier}</td>
                  <td className={TD}>
                    <code style={{ ...MONO, fontSize: '11.5px' }}>{i.stationRfc}</code>
                    <div className="text-[11px]" style={{ color: 'var(--ink-500)' }}>Clave {i.stationKey}</div>
                  </td>
                  <td className={TD}>
                    {i.fuelName}
                    {(i.fuelType || i.productKey || i.tar) && (
                      <div className="text-[11px]" style={{ color: 'var(--ink-500)' }}>
                        {[i.fuelType, i.productKey && `Producto ${i.productKey}`, i.tar && `TAR ${i.tar}`].filter(Boolean).join(' · ')}
                      </div>
                    )}
                  </td>
                  <td className={`${TD} text-right whitespace-nowrap`} style={MONO}>
                    {liters(i.quantity)}
                    {i.unit ? ` ${i.unit}` : ''}
                  </td>
                  <td className={`${TD} text-right`} style={MONO}>{money(i.unitValue)}</td>
                  <td className={`${TD} text-right`} style={MONO}>{money(i.amount)}</td>
                  <td className={`${TD} text-right whitespace-nowrap`} style={MONO}>
                    {i.taxes.length === 0
                      ? '—'
                      : i.taxes.map((t) => (
                          <div key={t.tax}>
                            {t.tax} {percent(t.rate)} · {money(t.amount)}
                          </div>
                        ))}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-2 text-[11.5px]" style={{ color: 'var(--ink-500)' }}>
          Los importes son los del XML; el IVA no se recalcula.
        </p>
      </section>
    </div>
  )
}

function NominaView({ data }: { data: NominaDetail }) {
  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap gap-x-8 gap-y-3">
        <Field label="Tipo">{data.payRoleType === 'E' ? 'Extraordinaria' : 'Ordinaria'}</Field>
        <Field label="Fecha de pago">{dateOnly(data.paymentDate)}</Field>
        <Field label="Periodo">
          {dateOnly(data.paymentStartDate)} – {dateOnly(data.paymentEndDate)}
        </Field>
        <Field label="Días pagados">{toNumber(data.paidDays)}</Field>
        <Field label="Percepciones">{money(data.totalPerceptions)}</Field>
        <Field label="Deducciones">{money(data.totalDeductions)}</Field>
        <Field label="Otros pagos">{money(data.totalAnotherPays)}</Field>
        <Field label="ISR retenido">{money(data.totalTaxesWithheld)}</Field>
      </div>

      <div className="grid gap-5 md:grid-cols-2">
        <section>
          <h3 className="text-[13px] font-extrabold mb-2" style={{ color: 'var(--ink-900)' }}>
            Percepciones ({data.perceptions.length})
          </h3>
          <div className="overflow-x-auto rounded-lg border" style={{ borderColor: 'var(--border)' }}>
            <table className="w-full">
              <thead style={{ background: 'var(--card)', color: 'var(--ink-700)' }}>
                <tr>
                  <th className={TH}>Concepto</th>
                  <th className={`${TH} text-right`}>Gravado</th>
                  <th className={`${TH} text-right`}>Exento</th>
                </tr>
              </thead>
              <tbody>
                {data.perceptions.map((p, i) => (
                  <tr key={`${p.code}-${i}`} style={{ borderTop: '1px solid var(--border)' }}>
                    <td className={TD}>
                      {p.concept}
                      <div className="text-[11px]" style={{ color: 'var(--ink-500)' }}>Clave SAT {p.code}</div>
                    </td>
                    <td className={`${TD} text-right`} style={MONO}>{money(p.taxed)}</td>
                    <td className={`${TD} text-right`} style={MONO}>{money(p.exempt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section>
          <h3 className="text-[13px] font-extrabold mb-2" style={{ color: 'var(--ink-900)' }}>
            Deducciones ({data.deductions.length})
          </h3>
          <div className="overflow-x-auto rounded-lg border" style={{ borderColor: 'var(--border)' }}>
            <table className="w-full">
              <thead style={{ background: 'var(--card)', color: 'var(--ink-700)' }}>
                <tr>
                  <th className={TH}>Concepto</th>
                  <th className={`${TH} text-right`}>Importe</th>
                </tr>
              </thead>
              <tbody>
                {data.deductions.map((d, i) => (
                  <tr key={`${d.key}-${i}`} style={{ borderTop: '1px solid var(--border)' }}>
                    <td className={TD}>
                      {d.concept}
                      <div className="text-[11px]" style={{ color: 'var(--ink-500)' }}>Tipo SAT {d.type} · {d.key}</div>
                    </td>
                    <td className={`${TD} text-right`} style={MONO}>{money(d.amount)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>

      <NominaExtendedView data={data} />
    </div>
  )
}

const yesNo = (v: boolean | null | undefined) => (v == null ? '—' : v ? 'Sí' : 'No')

/** Detalle que solo traen las nóminas ya leídas por completo; si no hay nada, no pinta nada. */
function NominaExtendedView({ data }: { data: NominaDetail }) {
  const r = data.receptor
  const e = data.emitter
  const otros = data.otherPayments ?? []
  const incapacidades = data.disabilities ?? []
  const horas = data.overtimes ?? []
  const acciones = data.stockOptions ?? []
  const hasAny = r || e || otros.length > 0 || incapacidades.length > 0 || horas.length > 0 || acciones.length > 0 || data.severance || data.retirement
  if (!hasAny) return null

  return (
    <div className="flex flex-col gap-5 border-t pt-5" style={{ borderColor: 'var(--border)' }}>
      {r && (
        <section>
          <h3 className="text-[13px] font-extrabold mb-2" style={{ color: 'var(--ink-900)' }}>Trabajador</h3>
          <div className="flex flex-wrap gap-x-8 gap-y-3">
            <Field label="CURP">{r.curp}</Field>
            <Field label="Número de empleado">{r.employeeNumber}</Field>
            <Field label="NSS">{r.socialSecurityNumber ?? '—'}</Field>
            <Field label="Puesto">{r.jobTitle ?? '—'}</Field>
            <Field label="Departamento">{r.department ?? '—'}</Field>
            <Field label="Inicio de relación">{r.employmentStartDate ? dateOnly(r.employmentStartDate) : '—'}</Field>
            <Field label="Antigüedad">{r.seniority ?? '—'}</Field>
            <Field label="Sindicalizado">{yesNo(r.isUnionized)}</Field>
            <Field label="Contrato">{r.contractType}</Field>
            <Field label="Jornada">{r.workdayType ?? '—'}</Field>
            <Field label="Régimen">{r.regimeType}</Field>
            <Field label="Periodicidad">{r.payFrequency}</Field>
            <Field label="Riesgo de puesto">{r.riskLevel ?? '—'}</Field>
            <Field label="Salario base">{r.baseSalary == null ? '—' : money(r.baseSalary)}</Field>
            <Field label="Salario diario integrado">{r.dailyIntegratedSalary == null ? '—' : money(r.dailyIntegratedSalary)}</Field>
            <Field label="Banco">{r.bank ?? '—'}</Field>
            <Field label="Cuenta">{r.bankAccount ?? '—'}</Field>
            <Field label="Entidad federativa">{r.state}</Field>
          </div>
          {r.subcontracts.length > 0 && (
            <p className="mt-2 text-[12.5px]" style={{ color: 'var(--ink-700)' }}>
              Subcontratación: {r.subcontracts.map((s) => `${s.taxId} (${toNumber(s.timePercentage)}%)`).join(' · ')}
            </p>
          )}
        </section>
      )}

      {e && (
        <section>
          <h3 className="text-[13px] font-extrabold mb-2" style={{ color: 'var(--ink-900)' }}>Patrón</h3>
          <div className="flex flex-wrap gap-x-8 gap-y-3">
            <Field label="CURP">{e.curp ?? '—'}</Field>
            <Field label="Registro patronal">{e.employerRegistration ?? '—'}</Field>
            <Field label="RFC patrón origen">{e.originEmployerRfc ?? '—'}</Field>
            <Field label="Origen del recurso">{e.resourceOrigin ?? '—'}</Field>
            <Field label="Recurso propio">{e.ownResourceAmount == null ? '—' : money(e.ownResourceAmount)}</Field>
          </div>
        </section>
      )}

      {otros.length > 0 && (
        <section>
          <h3 className="text-[13px] font-extrabold mb-2" style={{ color: 'var(--ink-900)' }}>Otros pagos ({otros.length})</h3>
          <div className="overflow-x-auto rounded-lg border" style={{ borderColor: 'var(--border)' }}>
            <table className="w-full">
              <thead style={{ background: 'var(--card)', color: 'var(--ink-700)' }}>
                <tr>
                  <th className={TH}>Concepto</th>
                  <th className={`${TH} text-right`}>Importe</th>
                  <th className={TH}>Detalle</th>
                </tr>
              </thead>
              <tbody>
                {otros.map((o, i) => (
                  <tr key={`${o.key}-${i}`} style={{ borderTop: '1px solid var(--border)' }}>
                    <td className={TD}>
                      {o.concept}
                      <div className="text-[11px]" style={{ color: 'var(--ink-500)' }}>Tipo SAT {o.type} · {o.key}</div>
                    </td>
                    <td className={`${TD} text-right`} style={MONO}>{money(o.amount)}</td>
                    <td className={TD}>
                      {o.subsidyCaused != null && <div>Subsidio causado {money(o.subsidyCaused)}</div>}
                      {o.balanceInFavor != null && (
                        <div>
                          Saldo a favor {money(o.balanceInFavor)} ({o.balanceYear}) · remanente {money(o.remainingBalance)}
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {horas.length > 0 && (
        <section>
          <h3 className="text-[13px] font-extrabold mb-2" style={{ color: 'var(--ink-900)' }}>Horas extra ({horas.length})</h3>
          <div className="overflow-x-auto rounded-lg border" style={{ borderColor: 'var(--border)' }}>
            <table className="w-full">
              <thead style={{ background: 'var(--card)', color: 'var(--ink-700)' }}>
                <tr>
                  <th className={TH}>Percepción</th>
                  <th className={TH}>Tipo</th>
                  <th className={`${TH} text-right`}>Días</th>
                  <th className={`${TH} text-right`}>Horas</th>
                  <th className={`${TH} text-right`}>Pagado</th>
                </tr>
              </thead>
              <tbody>
                {horas.map((h, i) => (
                  <tr key={i} style={{ borderTop: '1px solid var(--border)' }}>
                    <td className={TD}>{h.perceptionConcept}</td>
                    <td className={TD}>{h.type}</td>
                    <td className={`${TD} text-right`}>{h.days}</td>
                    <td className={`${TD} text-right`}>{h.hours}</td>
                    <td className={`${TD} text-right`} style={MONO}>{money(h.amount)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}

      {(acciones.length > 0 || incapacidades.length > 0 || data.severance || data.retirement) && (
        <section className="flex flex-col gap-1.5 text-[12.5px]" style={{ color: 'var(--ink-700)' }}>
          {acciones.map((a, i) => (
            <div key={`a${i}`}>
              <strong>Acciones o títulos</strong> ({a.perceptionConcept}): valor de mercado {money(a.marketValue)}, precio al otorgarse {money(a.grantPrice)}
            </div>
          ))}
          {incapacidades.map((d, i) => (
            <div key={`d${i}`}>
              <strong>Incapacidad</strong> tipo {d.type}: {d.days} día(s){d.amount != null ? `, ${money(d.amount)}` : ''}
            </div>
          ))}
          {data.severance && (
            <div>
              <strong>Separación / indemnización</strong>: pagado {money(data.severance.totalPaid)}, {data.severance.yearsOfService} año(s) de servicio, último sueldo mensual {money(data.severance.lastMonthlySalary)}, acumulable {money(data.severance.accruableIncome)}, no acumulable {money(data.severance.nonAccruableIncome)}
            </div>
          )}
          {data.retirement && (
            <div>
              <strong>Jubilación / pensión / retiro</strong>:
              {data.retirement.lumpSum != null ? ` una exhibición ${money(data.retirement.lumpSum)},` : ''}
              {data.retirement.installment != null ? ` parcialidad ${money(data.retirement.installment)},` : ''}
              {data.retirement.daily != null ? ` monto diario ${money(data.retirement.daily)},` : ''}
              {' '}acumulable {money(data.retirement.accruableIncome)}, no acumulable {money(data.retirement.nonAccruableIncome)}
            </div>
          )}
        </section>
      )}
    </div>
  )
}

function IneView({ data }: { data: IneDetail }) {
  return (
    <div className="flex flex-col gap-5">
      <div className="flex flex-wrap gap-x-8 gap-y-3">
        <Field label="Versión">{data.version}</Field>
        <Field label="Tipo de proceso">{data.processType}</Field>
        <Field label="Tipo de comité">{data.committeeType ?? '—'}</Field>
        <Field label="Id de contabilidad">{data.accountingId ?? '—'}</Field>
      </div>

      <section>
        <h3 className="text-[13px] font-extrabold mb-2" style={{ color: 'var(--ink-900)' }}>
          Entidades ({data.entities.length})
        </h3>
        {data.entities.length === 0 ? (
          <p className="text-[12.5px]" style={{ color: 'var(--ink-500)' }}>El complemento no trae entidades.</p>
        ) : (
          <div className="overflow-x-auto rounded-lg border" style={{ borderColor: 'var(--border)' }}>
            <table className="w-full">
              <thead style={{ background: 'var(--card)', color: 'var(--ink-700)' }}>
                <tr>
                  <th className={TH}>Entidad</th>
                  <th className={TH}>Ámbito</th>
                  <th className={TH}>Contabilidades</th>
                </tr>
              </thead>
              <tbody>
                {data.entities.map((e, i) => (
                  <tr key={`${e.key}-${i}`} style={{ borderTop: '1px solid var(--border)' }}>
                    <td className={TD} style={MONO}>{e.key}</td>
                    <td className={TD}>{e.scope ?? '—'}</td>
                    <td className={TD} style={MONO}>{e.accountings.length === 0 ? '—' : e.accountings.join(', ')}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  )
}
