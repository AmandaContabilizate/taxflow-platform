import { formatMoney } from '@/features/declaration-report/lib/reportDetail'
import type { LatePaymentTax, LatePayment } from '@/features/declaration-report/types'
import { DISPLAY, MONO } from '../constants'
import { fmtDate } from './parts'

const day = (iso: string) => fmtDate(`${iso}T00:00:00`)

const COLS = ['Concepto', 'Impuesto', 'Actualización', 'Recargos', 'Total']

/** "Si pagas hoy": estimado de actualización y recargos. No pinta nada sin `latePayment`. */
export function LatePaymentCharges({ latePayment }: { latePayment: LatePayment | null | undefined }) {
  if (!latePayment) return null
  const lp = latePayment
  const rows: Array<[string, LatePaymentTax]> = []
  if (lp.isr) rows.push(['ISR', lp.isr])
  if (lp.iva) rows.push(['IVA', lp.iva])

  return (
    <section
      className="rounded-2xl overflow-hidden"
      style={{ ...DISPLAY, background: 'var(--card)', border: '1px solid var(--border)' }}
    >
      <div className="px-5 pt-4 pb-3">
        <h3 className="text-[15px] font-extrabold" style={{ color: 'var(--ink-900)' }}>
          Si pagas hoy ({day(lp.paymentDate)})
        </h3>
        <p className="text-[12.5px] mt-1" style={{ color: 'var(--ink-500)' }}>
          Venció el {day(lp.dueDate)} · {lp.surchargeMonths} meses de recargos · factor de
          actualización <span style={MONO}>{lp.updateFactor}</span>
        </p>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-[13px]">
          <thead>
            <tr style={{ borderTop: '1px solid var(--border)', borderBottom: '1px solid var(--border)' }}>
              {COLS.map((c, i) => (
                <th
                  key={c}
                  className={`px-5 py-2 text-[11.5px] font-bold uppercase tracking-wider ${i === 0 ? 'text-left' : 'text-right'}`}
                  style={{ color: 'var(--ink-500)' }}
                >
                  {c}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map(([label, t]) => (
              <tr key={label} style={{ borderBottom: '1px solid var(--border)' }}>
                <td className="px-5 py-2.5 font-bold" style={{ color: 'var(--ink-900)' }}>{label}</td>
                <Cell value={t.tax} />
                <Cell value={t.update} />
                <Cell value={t.surcharges} />
                <Cell value={t.total} bold />
              </tr>
            ))}
            <tr>
              <td className="px-5 py-3 font-extrabold" style={{ color: 'var(--ink-900)' }}>Total</td>
              <Cell value={lp.totalTax} bold />
              <Cell value={lp.totalUpdate} bold />
              <Cell value={lp.totalSurcharges} bold />
              <Cell value={lp.totalToPay} bold />
            </tr>
          </tbody>
        </table>
      </div>

      {lp.warnings.length > 0 && (
        <ul className="px-5 pt-3 text-[12.5px] list-disc list-inside" style={{ color: 'var(--danger)' }}>
          {lp.warnings.map((w) => (
            <li key={w}>{w}</li>
          ))}
        </ul>
      )}

      <p className="px-5 py-3 text-[12px]" style={{ color: 'var(--ink-500)' }}>
        Estimado con el INPC publicado y la tasa de recargos vigente. El monto exacto lo calcula el
        SAT al generar tu línea de captura.
      </p>
    </section>
  )
}

function Cell({ value, bold }: { value: number; bold?: boolean }) {
  return (
    <td
      className="px-5 py-2.5 text-right tabular-nums whitespace-nowrap"
      style={{ ...MONO, color: 'var(--ink-900)', fontWeight: bold ? 800 : 500 }}
    >
      {formatMoney(value)}
    </td>
  )
}
