'use client'

import type { AnnualDeclarationItem } from '@/features/annual-declarations/types'
import { MONO } from '../../constants'
import { Btn } from '../../ui'
import { fmtDate } from '../parts'
import { annualStatusBadge } from './anuales-status'

export function AnualesTabla({
  items,
  loading,
  onOpen,
}: {
  items: AnnualDeclarationItem[]
  loading: boolean
  onOpen: (r: AnnualDeclarationItem) => void
}) {
  return (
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
                <Btn kind="ghost" size="sm" onClick={() => onOpen(r)}>
                  Abrir
                </Btn>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
