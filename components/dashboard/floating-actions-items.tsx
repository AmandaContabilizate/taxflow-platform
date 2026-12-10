'use client'

import { Bot, Coins } from 'lucide-react'
import type { Ref } from 'react'
import { DISPLAY } from './constants'

const WHATSAPP_URL = 'https://wa.me/5215635798030'

const PILL =
  'ui-press fa-pill flex items-center gap-3 min-h-11 rounded-full border border-[var(--border-strong)] bg-[var(--card)] py-[3px] shadow-[var(--sh-3)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]'

interface ItemsProps {
  alignLeft: boolean
  visto: boolean
  showReferidos: boolean
  firstRef: Ref<HTMLAnchorElement>
  onReferidos: () => void
  onClose: () => void
}

export function FloatingActionItems({ alignLeft, visto, showReferidos, firstRef, onReferidos, onClose }: ItemsProps) {
  const dir = alignLeft ? 'flex-row-reverse pl-[9px] pr-4' : 'pr-[9px] pl-4'
  return (
    <>
      <a
        ref={firstRef}
        href={WHATSAPP_URL}
        target="_blank"
        rel="noopener noreferrer"
        onClick={onClose}
        aria-label="Abrir chat con Conta Vic en WhatsApp"
        className={`${PILL} ${dir}`}
        style={{ ['--fa-i' as string]: 0 }}
      >
        <span className="flex flex-col leading-tight whitespace-nowrap" style={{ textAlign: alignLeft ? 'left' : 'right' }}>
          <span className="text-[13.5px] font-extrabold text-[var(--foreground)]" style={DISPLAY}>Conta Vic</span>
          <span className="text-[11px] font-medium text-[var(--ink-500)]">Tu asistente contable · 24/7</span>
        </span>
        <span className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full bg-[var(--brand-500)] text-[var(--on-brand)]">
          <Bot size={18} />
        </span>
      </a>
      {showReferidos && (
        <button
          type="button"
          onClick={onReferidos}
          aria-label="Abrir programa de referidos"
          className={`${PILL} ${dir} cursor-pointer`}
          style={{ ['--fa-i' as string]: 1 }}
        >
          <span className="flex items-center gap-1.5 whitespace-nowrap">
            <span className="text-[13.5px] font-extrabold text-[var(--foreground)]" style={DISPLAY}>Referidos</span>
            <span className="inline-flex h-[18px] items-center rounded-full bg-[var(--brand-50)] px-1.5 text-[10.5px] font-extrabold leading-none text-[var(--brand-700)]">
              {visto ? '5 %' : 'Nuevo · 5 %'}
            </span>
          </span>
          <span className="flex h-9 w-9 flex-shrink-0 items-center justify-center rounded-full bg-[var(--violet-soft)] text-[var(--violet-ink)]">
            <Coins size={18} />
          </span>
        </button>
      )}
    </>
  )
}
