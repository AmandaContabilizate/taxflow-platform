import {
  PlayCircle,
  Sparkles,
} from 'lucide-react'
import { useHasRfc, useRfcStore } from '@/features/taxpayers/stores/rfcStore'
import { DISPLAY } from '../constants'
import { FiscalCredibility } from '../fiscal-credibility'
import { FiscalScore } from '../fiscal-score'
import { FinancialSummary } from '../financial-summary'
import { ReferidosPromo } from '../referidos-promo'
import { TipsHomeCard } from '../tips/tips-home-card'
import type { GoFn } from '../types'
import { Btn, CiecWarningBanner, VideoSlot } from '../ui'
import { UpcomingDates } from '../upcoming-dates'
import { getCiecBlockStatus, isConnectedByEfirmaOnly, isSatConnected } from '../sat-connection.utils'
import { CiecBlockedScreen } from './ciec-blocked'
import { NeedsSatConnect } from './needs-sat-connect'

interface Props {
  go: GoFn
  firstName: string
  /** Abre el detalle de un tip fiscal (tip-detail con ?tip=id). */
  openTip?: (tipId: number) => void
}

export function HomeScreen({ go, openTip }: Props) {
  const { hasRfc, loading } = useHasRfc()
  const { selectedRfcInfo } = useRfcStore()

  if (loading) return null

  // Perfil Empresa: la autorización hacia la empresa se registra sola al vincularse (ya no hay aviso aquí);
  // la persona la ve o la retira desde Mi cuenta.
  if (!hasRfc) {
    return (
      <div className="flex flex-col gap-6">
        <NeedsSatConnect go={go} feature="empezar a gestionar tus impuestos" />
      </div>
    )
  }

  const ciecBlock = getCiecBlockStatus(selectedRfcInfo)
  if (!isSatConnected(selectedRfcInfo) && !ciecBlock) {
    return (
      <div className="flex flex-col gap-6">
        <NeedsSatConnect go={go} feature="empezar a gestionar tus impuestos" />
      </div>
    )
  }
  if (ciecBlock === 'invalid') return <CiecBlockedScreen go={go} state="invalid" />

  return (
    <div className="flex flex-col gap-6">
      {ciecBlock === 'unverified' && <CiecWarningBanner go={go} variant="unverified" />}
      {isConnectedByEfirmaOnly(selectedRfcInfo) && <CiecWarningBanner go={go} variant="efirma" />}
      <FiscalScore go={go} />

      {/* Programa de referidos: gancho (o saldo, si ya tiene) con entrada suave una vez por sesión. */}
      <ReferidosPromo go={go} />

      <FiscalCredibility go={go} />

      {/* Tips fiscales por régimen (spec-tips-fiscales §6): 3 de mayor severidad; no se pinta si no hay. */}
      {openTip && <TipsHomeCard go={go} openTip={openTip} />}

      <FinancialSummary />

      <div
        className="rounded-3xl p-6 lg:p-7"
        style={{ background: 'var(--hero-amber)', border: '1px solid var(--hero-amber-border)' }}
      >
        <div className="flex items-start gap-4 flex-wrap">
          <div
            className="w-12 h-12 rounded-2xl flex items-center justify-center flex-shrink-0"
            style={{ background: 'var(--hero-amber-icon-bg)', color: 'var(--violet-ink)' }}
          >
            <Sparkles size={22} />
          </div>
          <div className="flex-1 min-w-0 max-w-[560px]">
            <div className="text-[20px] font-extrabold tracking-tight" style={DISPLAY}>
              ¿Es tu primera vez aquí?
            </div>
            <div className="text-[14px] mt-1.5 leading-relaxed" style={{ color: 'var(--ink-700)' }}>
              Te dejamos un video corto donde te explicamos qué es cada cosa y cómo usar tu panel sin perderte.
            </div>
            <div className="mt-4">
              <Btn kind="primary" onClick={() => go('ayuda')}>
                <PlayCircle size={18} /> Ver tutorial de bienvenida
              </Btn>
            </div>
          </div>
        </div>
      </div>

      <UpcomingDates />
    </div>
  )
}
