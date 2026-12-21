'use client'

import { ArrowUpRight, Lightbulb } from 'lucide-react'
import { sortTips, useMyTips } from '@/features/tips/hooks/useMyTips'
import { DISPLAY } from '../constants'
import type { GoFn } from '../types'
import { Btn } from '../ui'
import { TipCard } from './tip-ui'

interface Props {
  go: GoFn
  openTip: (tipId: number) => void
}

/** Inicio del cliente: los 3 tips de mayor severidad + "Ver todos" (spec-tips-fiscales §6). Oculta si no hay. */
export function TipsHomeCard({ go, openTip }: Props) {
  const { tips, loaded } = useMyTips()
  if (!loaded || tips.length === 0) return null
  const sorted = sortTips(tips)
  const top = sorted.slice(0, 3)
  const alerts = sorted.filter((t) => t.severity === 3).length

  return (
    <div
      className="tip-enter rounded-3xl p-6 lg:p-7"
      style={{ background: 'var(--card)', border: '1px solid var(--border)', boxShadow: 'var(--sh-1)' }}
    >
      <div className="flex items-start justify-between gap-4 flex-wrap">
        <div className="flex items-start gap-3">
          <div
            className="w-11 h-11 rounded-xl flex items-center justify-center flex-shrink-0"
            style={{ background: 'var(--brand-50)', color: 'var(--brand-700)' }}
          >
            <Lightbulb size={20} />
          </div>
          <div>
            <div className="text-[20px] font-extrabold tracking-tight" style={DISPLAY}>
              Tips fiscales para ti
            </div>
            <div className="text-[13.5px] mt-1 leading-relaxed" style={{ color: 'var(--ink-500)' }}>
              {alerts > 0
                ? `${alerts === 1 ? '1 alerta' : `${alerts} alertas`} y ${sorted.length - alerts} más, según tu régimen y tus facturas.`
                : 'Según tu régimen y lo que vemos en tus facturas y declaraciones.'}
            </div>
          </div>
        </div>
        <Btn kind="ghost" size="sm" onClick={() => go('aprende')}>
          Ver {sorted.length === 1 ? 'el tip' : `todos (${sorted.length})`} <ArrowUpRight size={15} />
        </Btn>
      </div>
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3 mt-5">
        {top.map((tip, i) => (
          <TipCard key={tip.id} tip={tip} compact index={i + 1} onOpen={(t) => openTip(t.id)} />
        ))}
      </div>
    </div>
  )
}
