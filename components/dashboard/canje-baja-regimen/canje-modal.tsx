'use client'

import { Loader2 } from 'lucide-react'
import { useEffect, useState } from 'react'
import {
  useInvalidateRegimeCancellations,
  useRegimeCancellationCredits,
} from '@/features/regimeCancellations/hooks/useRegimeCancellationQueries'
import type {
  RegimeCancellationItem,
  RegimeCancellationTaxpayer,
} from '@/features/regimeCancellations/types'
import { declarationPeriodLabel, Notice, secondaryBtn, secondaryBtnStyle } from '../cancelaciones/parts'
import { fmtDate } from '../declaraciones/parts'
import { fmtSatDate } from './dates'
import { Modal } from '../modal'
import { Badge } from '../ui'
import { RedeemForm } from './redeem-form'

const money = (n: number) => n.toLocaleString('es-MX', { style: 'currency', currency: 'MXN' })

/**
 * Modal de canje de un contribuyente: sus declaraciones canceladas por baja de régimen (pendientes y ya
 * canjeadas) y, por cada pendiente, el formulario con las opciones válidas. Se abre desde el botón de la
 * primera columna, el RFC o el correo.
 */
export function CanjeModal({
  taxpayer,
  canRedeem,
  onClose,
}: {
  taxpayer: RegimeCancellationTaxpayer | null
  canRedeem: boolean
  onClose: () => void
}) {
  const credits = useRegimeCancellationCredits(taxpayer?.taxpayerId ?? null)
  const invalidate = useInvalidateRegimeCancellations()
  const [selected, setSelected] = useState<number | null>(null)
  const [done, setDone] = useState<string | null>(null)

  useEffect(() => {
    setSelected(null)
    setDone(null)
  }, [taxpayer?.taxpayerId])

  const items = credits.data?.items ?? []
  const pending = items.filter((i) => !i.isRedeemed)
  const redeemed = items.filter((i) => i.isRedeemed)

  const handleDone = (label: string) => {
    setSelected(null)
    setDone(`${label} canjeada. Ya quedó en bitácora.`)
    void invalidate()
  }

  return (
    <Modal
      isOpen={taxpayer != null}
      onClose={onClose}
      title={`Canje por baja de régimen · ${taxpayer?.rfc ?? ''}`}
      maxWidth={760}
    >
      <div className="flex flex-col gap-4">
        {taxpayer && (
          <div className="text-[13px]" style={{ color: 'var(--ink-700)' }}>
            <div className="font-semibold" style={{ color: 'var(--ink-900)' }}>
              {taxpayer.legalName || taxpayer.ownerFullName || taxpayer.rfc}
            </div>
            {taxpayer.ownerEmail && <div style={{ color: 'var(--ink-500)' }}>{taxpayer.ownerEmail}</div>}
          </div>
        )}

        {done && <Notice kind="success">{done}</Notice>}

        {credits.isPending ? (
          <div className="py-8 flex items-center justify-center gap-2 text-[13px]" style={{ color: 'var(--ink-500)' }}>
            <Loader2 size={16} className="animate-spin" /> Cargando…
          </div>
        ) : credits.isError ? (
          <Notice kind="danger">{credits.error.message}</Notice>
        ) : (
          <>
            <Section title={`Pendientes de canje (${pending.length})`}>
              {pending.length === 0 ? (
                <div className="px-4 py-4 text-[13px]" style={{ color: 'var(--ink-500)' }}>
                  No tiene declaraciones pendientes de canje.
                </div>
              ) : (
                pending.map((c) => (
                  <div key={c.declarationId} style={{ borderTop: '1px solid var(--border)' }}>
                    <CreditRow
                      credit={c}
                      active={selected === c.declarationId}
                      canRedeem={canRedeem}
                      onToggle={() => setSelected(selected === c.declarationId ? null : c.declarationId)}
                    />
                    {selected === c.declarationId && canRedeem && (
                      <RedeemForm
                        credit={c}
                        onCancel={() => setSelected(null)}
                        onDone={() => handleDone(declarationPeriodLabel(c.fiscalYear, c.periodValueId))}
                      />
                    )}
                  </div>
                ))
              )}
            </Section>

            {redeemed.length > 0 && (
              <Section title={`Ya canjeadas (${redeemed.length})`}>
                {redeemed.map((c) => (
                  <div key={c.declarationId} className="px-4 py-3 text-[12.5px]" style={{ borderTop: '1px solid var(--border)' }}>
                    <div className="font-bold" style={{ color: 'var(--ink-900)' }}>
                      {declarationPeriodLabel(c.fiscalYear, c.periodValueId)}
                      {c.taxRegimeSatCode ? ` · ${c.taxRegimeSatCode}` : ''}
                    </div>
                    {c.redemption && (
                      <div style={{ color: 'var(--ink-700)' }}>
                        {c.redemption.redemptionTypeDescription}
                        {c.redemption.newDeclarationFiscalYear != null &&
                          ` → ${declarationPeriodLabel(c.redemption.newDeclarationFiscalYear, c.redemption.newDeclarationPeriodValueId, c.redemption.newDeclarationComplementNumber)}${c.redemption.newDeclarationTaxRegimeSatCode ? ` · ${c.redemption.newDeclarationTaxRegimeSatCode}` : ''}`}
                        {c.redemption.refundAmount != null && ` · ${money(c.redemption.refundAmount)}`}
                        {` · ${fmtDate(c.redemption.createdAt)}`}
                        {c.redemption.createdByEmail ? ` · ${c.redemption.createdByEmail}` : ''}
                        {c.redemption.note ? ` · “${c.redemption.note}”` : ''}
                      </div>
                    )}
                  </div>
                ))}
              </Section>
            )}
          </>
        )}

        <div className="flex justify-end">
          <button type="button" onClick={onClose} className={secondaryBtn} style={secondaryBtnStyle}>
            Cerrar
          </button>
        </div>
      </div>
    </Modal>
  )
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="rounded-xl overflow-hidden" style={{ border: '1px solid var(--border)', background: 'var(--card)' }}>
      <div className="px-4 py-2.5 text-[12px] font-extrabold" style={{ color: 'var(--ink-700)', background: 'var(--ink-50)' }}>
        {title}
      </div>
      {children}
    </div>
  )
}

function CreditRow({
  credit,
  active,
  canRedeem,
  onToggle,
}: {
  credit: RegimeCancellationItem
  active: boolean
  canRedeem: boolean
  onToggle: () => void
}) {
  return (
    <div className="px-4 py-3 flex items-center gap-3 flex-wrap">
      {canRedeem && (
        <button
          type="button"
          onClick={onToggle}
          className="px-3.5 py-2 rounded-xl text-[12.5px] font-bold whitespace-nowrap cursor-pointer"
          style={{ background: 'var(--card)', border: '1px solid var(--border-strong)', color: 'var(--foreground)' }}
        >
          {active ? 'Ocultar' : 'Canjear'}
        </button>
      )}
      <div className="min-w-0 flex-1">
        <div className="text-[13px] font-bold" style={{ color: 'var(--ink-900)' }}>
          {declarationPeriodLabel(credit.fiscalYear, credit.periodValueId)}
          {credit.taxRegimeSatCode ? ` · ${credit.taxRegimeSatCode}` : ''}
        </div>
        <div className="text-[11.5px]" style={{ color: 'var(--ink-500)' }}>
          Paquete {money(credit.packageAmount)} · {credit.packageCredits} créditos
        </div>
        <div className="text-[11.5px]" style={{ color: 'var(--ink-500)' }}>
          {credit.regimeEndDate ? `Baja del régimen: ${fmtSatDate(credit.regimeEndDate)}` : 'Baja del régimen: sin fecha'}
          {credit.cancelledAt ? ` · detectada y cancelada el ${fmtDate(credit.cancelledAt)}` : ''}
        </div>
        {credit.cancellationNote && (
          <div className="text-[11.5px]" style={{ color: 'var(--ink-500)' }}>{credit.cancellationNote}</div>
        )}
      </div>
      <Badge kind="amber">Se le debe</Badge>
    </div>
  )
}
