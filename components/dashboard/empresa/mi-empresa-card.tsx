'use client'

import { Building2, ChevronRight, FileCheck2, Receipt, Users } from 'lucide-react'
import { type ComponentType, type ReactNode, useEffect, useState } from 'react'
import { getMyCompanySummary } from '@/features/empresa/actions/getMyCompanySummary.action'
import { getMyCompanyStatements } from '@/features/empresa/actions/statements.action'
import { STATEMENT_STATUS, type CompanyStatement, type CompanySummary } from '@/features/empresa/types'
import type { GoFn } from '../types'
import { Badge, Card, Divider } from '../ui'

/**
 * Sección "Mi empresa" de Mi cuenta para el administrador de la empresa (decisión de Amanda 2026-12-08:
 * Facturación sale del menú lateral y vive aquí). Misma gramática que "Preferencias": una tarjeta con
 * filas (icono · título · subtítulo · dato a la derecha), nada de cajas dentro de cajas. Cada fila abre
 * la pantalla que la explica; la de estados de cuenta abre la pantalla completa que ya no está en el menú.
 */
export function MiEmpresaCard({ go }: { go: GoFn }) {
  const [summary, setSummary] = useState<CompanySummary | null>(null)
  const [statements, setStatements] = useState<CompanyStatement[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let alive = true
    ;(async () => {
      try {
        const [s, st] = await Promise.all([getMyCompanySummary(), getMyCompanyStatements()])
        if (!alive) return
        if (s.success) setSummary(s.value.resumen)
        else setError(s.error.message)
        if (st.success) setStatements(st.value)
      } catch (e) {
        console.error('[MiEmpresaCard] carga falló:', e)
        if (alive) setError('No pudimos cargar los datos de tu empresa.')
      } finally {
        if (alive) setLoading(false)
      }
    })()
    return () => {
      alive = false
    }
  }, [])

  const latest = statements.length > 0 ? [...statements].sort((a, b) => b.createdAt.localeCompare(a.createdAt))[0] : null
  const pending = statements.filter((s) => s.status === 2 || s.status === 4)
  const annual = summary?.annual ?? null
  const invitedWithoutAccount = summary ? Math.max(0, summary.personsCount - summary.linkedUsersCount) : 0

  return (
    <div>
      <div className="text-[11px] font-extrabold uppercase tracking-wider mb-2.5 px-1" style={{ color: 'var(--ink-500)' }}>
        Mi empresa
      </div>
      <Card>
        {loading ? (
          <div className="px-4 py-3.5 text-[13px]" style={{ color: 'var(--ink-500)' }}>
            Cargando…
          </div>
        ) : error || !summary ? (
          <div className="px-4 py-3.5 text-[13px]" style={{ color: 'var(--ink-500)' }}>
            {error ?? 'Sin datos de la empresa.'}
          </div>
        ) : (
          <>
            <Row
              Icon={Building2}
              iconBg="var(--brand-50)"
              iconColor="var(--brand-700)"
              title={summary.name}
              subtitle={[summary.billingMode === 2 ? 'Pago por transferencia' : 'Pago con tarjeta', summary.accountExecutiveName ? `Ejecutivo: ${summary.accountExecutiveName}` : null]
                .filter(Boolean)
                .join(' · ')}
            />
            <Divider />
            <Row
              Icon={Users}
              title="Personas"
              subtitle={`${summary.linkedUsersCount} con cuenta${invitedWithoutAccount > 0 ? ` · ${invitedWithoutAccount} por registrarse` : ''}`}
              right={<Figure>{summary.personsCount}</Figure>}
              onClick={() => go('empresa-personas')}
            />
            {annual && (
              <>
                <Divider />
                <Row
                  Icon={FileCheck2}
                  title={`Declaraciones anuales ${annual.fiscalYear}`}
                  subtitle={
                    annual.hasPlan
                      ? `${annual.assigned} ${annual.assigned === 1 ? 'usada' : 'usadas'} de ${annual.contracted} · ${annual.available} disponibles`
                      : 'Sin declaraciones contratadas para este ejercicio'
                  }
                  right={
                    annual.hasPlan ? (
                      <div className="flex items-center gap-2.5">
                        <Meter value={annual.assigned} max={annual.contracted} />
                        <Figure>
                          {annual.assigned}
                          <span style={{ color: 'var(--ink-300)' }}>/{annual.contracted}</span>
                        </Figure>
                      </div>
                    ) : null
                  }
                  onClick={() => go('empresa-resumen')}
                />
              </>
            )}
            <Divider />
            <Row
              Icon={Receipt}
              title="Estados de cuenta"
              subtitle={
                latest
                  ? `${periodLabel(latest.period)} · ${mxn(latest.total)}${pending.length > 1 ? ` · ${pending.length} pendientes` : ''}`
                  : 'Todavía no hay estados de cuenta'
              }
              right={latest ? <Badge kind={(STATEMENT_STATUS[latest.status] ?? STATEMENT_STATUS[1]).kind}>{(STATEMENT_STATUS[latest.status] ?? STATEMENT_STATUS[1]).label}</Badge> : null}
              onClick={() => go('empresa-facturacion')}
            />
          </>
        )}
      </Card>
    </div>
  )
}

interface RowProps {
  Icon: ComponentType<{ size?: number }>
  title: string
  subtitle: string
  iconBg?: string
  iconColor?: string
  right?: ReactNode
  onClick?: () => void
}

/** Misma fila que `AccountRow` de cuenta.tsx (icono 40px, título 14.5, subtítulo 12.5); aquí el dato de la derecha se pinta siempre. */
function Row({ Icon, title, subtitle, iconBg, iconColor, right, onClick }: RowProps) {
  const content = (
    <>
      <div
        className="w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0"
        style={{ background: iconBg ?? 'var(--ink-50)', color: iconColor ?? 'var(--ink-700)' }}
      >
        <Icon size={18} />
      </div>
      <div className="flex-1 min-w-0">
        <div className="font-bold text-[14.5px] truncate" style={{ color: 'var(--ink-900)' }}>
          {title}
        </div>
        <div className="text-[12.5px] mt-0.5 truncate" style={{ color: 'var(--ink-500)' }}>
          {subtitle}
        </div>
      </div>
      {right}
      {onClick && <ChevronRight size={16} className="flex-shrink-0" style={{ color: 'var(--ink-300)' }} />}
    </>
  )
  if (!onClick) return <div className="w-full px-4 py-3.5 flex items-center gap-3">{content}</div>
  return (
    <button
      type="button"
      onClick={onClick}
      className="w-full px-4 py-3.5 flex items-center gap-3 text-left transition-[background-color,transform] duration-150 hover:bg-[var(--ink-50)] active:scale-[0.99]"
    >
      {content}
    </button>
  )
}

/** Cifra a la derecha de la fila: tabular para que alinee con las demás filas. */
function Figure({ children }: { children: ReactNode }) {
  return (
    <div className="text-[15px] font-extrabold tabular-nums whitespace-nowrap" style={{ color: 'var(--ink-900)' }}>
      {children}
    </div>
  )
}

/** Barra fina de cupo usado; el color avisa cuando queda poco. */
function Meter({ value, max }: { value: number; max: number }) {
  const pct = max > 0 ? Math.min(100, Math.round((100 * value) / max)) : 0
  const tone = pct >= 90 ? 'var(--danger)' : 'var(--brand-500)'
  return (
    <div className="w-16 h-1.5 rounded-full overflow-hidden" style={{ background: 'var(--ink-100)' }} aria-hidden>
      <div className="h-full rounded-full" style={{ width: `${Math.max(pct > 0 ? 4 : 0, pct)}%`, background: tone }} />
    </div>
  )
}

const MONTHS = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre']

function periodLabel(period: string): string {
  const [y, m] = period.split('-')
  const month = Number(m)
  if (!y || !month || month < 1 || month > 12) return period
  return `${MONTHS[month - 1].charAt(0).toUpperCase()}${MONTHS[month - 1].slice(1)} ${y}`
}

function mxn(n: number): string {
  return n.toLocaleString('es-MX', { style: 'currency', currency: 'MXN', maximumFractionDigits: 2 })
}
