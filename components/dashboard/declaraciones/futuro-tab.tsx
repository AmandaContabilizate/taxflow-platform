'use client'

import { CalendarClock, CheckCircle2, ClipboardCheck, Lock } from 'lucide-react'
import { getFuturePlan } from '@/features/declarations/actions/getFuturePlan.action'
import type { FuturePlanBadge } from '@/features/declarations/types'
import { DISPLAY } from '../constants'
import { Badge, Card, Divider, Pill } from '../ui'
import { DeclarationYearGroups } from './declaration-year-groups'
import { groupByYearAndRegime } from './group-declarations'
import { SequenceHoldNote } from './sequence-hold-note'
import {
  DeclarationFilters,
  HeroTile,
  TabEmpty,
  TabError,
  TabLoading,
  monthYear,
  useDeclarationFilters,
  useRfcResource,
  withoutUnknownStatus,
} from './parts'

const BADGE: Record<FuturePlanBadge, { kind: 'brand' | 'default' | 'amber'; label: string }> = {
  Siguiente: { kind: 'brand', label: 'Siguiente' },
  Programada: { kind: 'default', label: 'Programada' },
  // Modo secuencial 612: la futura espera a que se regularice el pasado del régimen.
  EnEspera: { kind: 'amber', label: 'En espera' },
}

export function FuturoTab() {
  const state = useRfcResource(getFuturePlan)
  const upcoming = state.status === 'ready' ? withoutUnknownStatus(state.data.upcoming) : []
  const { filtered, filters } = useDeclarationFilters(upcoming)
  const groups = groupByYearAndRegime(filtered, 'asc')

  if (state.status === 'loading') return <TabLoading label="Cargando tu plan a futuro…" />
  if (state.status === 'error') return <TabError message={state.message} />

  const { presentedThisYear, remainingInPlan } = state.data

  if (remainingInPlan === 0 && upcoming.length === 0) {
    return <TabEmpty message="No tienes un plan a futuro activo." />
  }

  return (
    <>
      <div
        className="rounded-3xl p-6 lg:p-7 text-white"
        style={{ background: 'linear-gradient(155deg,#00D3A1 0%,#00AD87 75%)', boxShadow: 'var(--sh-brand)' }}
      >
        <div className="text-[12px] font-extrabold uppercase tracking-wider" style={{ color: 'rgba(255,255,255,0.85)' }}>
          Plan a futuro
        </div>
        <div className="text-[28px] lg:text-[32px] font-extrabold tracking-tight mt-2" style={DISPLAY}>
          Tus declaraciones mensuales, ya contratadas
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-5">
          <HeroTile label="Presentadas este año" value={String(presentedThisYear)} />
          <HeroTile label="Restantes en tu plan" value={String(remainingInPlan)} highlight />
        </div>
      </div>

      <DeclarationFilters {...filters} />

      <Card>
        <div className="px-5 py-4 flex items-center justify-between flex-wrap gap-2">
          <div>
            <div className="text-[15px] font-extrabold" style={{ color: 'var(--ink-900)' }}>
              Lo que viene en tu plan
            </div>
            <div className="text-[12.5px]" style={{ color: 'var(--ink-500)' }}>
              Próximas declaraciones mensuales · ya contratadas
            </div>
          </div>
          <Pill kind="brand">
            <CheckCircle2 size={12} />{' '}
            {remainingInPlan === 1
              ? '1 declaración por venir'
              : `${remainingInPlan} declaraciones por venir`}
          </Pill>
        </div>
        <Divider />
        {filtered.length === 0 ? (
          <div className="text-center py-8">
            <div style={{ color: 'var(--ink-500)' }}>
              {upcoming.length === 0
                ? 'Sin próximas declaraciones programadas.'
                : 'No hay declaraciones con esos filtros.'}
            </div>
          </div>
        ) : (
          <DeclarationYearGroups
            groups={groups}
            getKey={(f) => f.declarationId}
            renderItem={(f) => {
              const badge = BADGE[f.badge]
              const isNext = f.badge === 'Siguiente'
              return (
                <div className="flex items-center gap-3 px-5 py-4">
                  <div
                    className="w-11 h-11 rounded-2xl flex items-center justify-center flex-shrink-0"
                    style={{
                      background: isNext ? 'var(--brand-100)' : 'var(--ink-50)',
                      color: isNext ? 'var(--brand-700)' : 'var(--ink-500)',
                    }}
                  >
                    {isNext ? <ClipboardCheck size={18} /> : <CalendarClock size={18} />}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <div className="font-bold text-[14.5px]" style={{ color: 'var(--ink-900)' }}>
                        {monthYear(f.fiscalYear, f.month)}
                      </div>
                      <Badge kind={badge.kind}>{badge.label}</Badge>
                    </div>
                    <SequenceHoldNote hold={f.sequenceHold} allowBuyComplement />
                  </div>
                  {!isNext && f.badge !== 'EnEspera' && (
                    <span className="text-[12px] flex items-center gap-1" style={{ color: 'var(--ink-500)' }}>
                      <Lock size={12} /> Aún no inicia
                    </span>
                  )}
                </div>
              )
            }}
          />
        )}
      </Card>
    </>
  )
}
