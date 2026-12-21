'use client'

import { Bot, X } from 'lucide-react'
import { useEffect, useId, useRef, useState } from 'react'
import { FloatingActionItems } from './floating-actions-items'
import { useDraggableSnap } from './hooks/useDraggableSnap'
import type { GoFn } from './types'

/** Se marca cuando el cliente abre Referidos: el punto "Nuevo" deja de mostrarse. */
export const REFERIDOS_VISTO_KEY = 'referidos-visto'

const CSS = `
@keyframes fa-in { from { opacity: 0; transform: translateY(8px); } to { opacity: 1; transform: translateY(0); } }
@keyframes fa-fade { from { opacity: 0; } to { opacity: 1; } }
@keyframes fa-anillo { 0% { transform: scale(1); opacity: 0.7; } 100% { transform: scale(2.2); opacity: 0; } }
.fa-pill { animation: fa-in 180ms var(--ease-out-strong) backwards; animation-delay: calc(var(--fa-i, 0) * 40ms); }
.fa-anillo { animation: fa-anillo 1.1s var(--ease-out-strong) 900ms 3; }
.fa-icono { transition: transform 180ms var(--ease-out-strong); }
@media (hover: hover) and (pointer: fine) {
  .fa-pill:hover { background: var(--muted); }
}
@media (prefers-reduced-motion: reduce) {
  .fa-pill { animation: fa-fade 150ms ease-out backwards; animation-delay: 0ms; }
  .fa-anillo { animation: none; opacity: 0; }
  .fa-icono { transition: none; }
}
`

export function FloatingActions({ go, showReferidos }: { go: GoFn; showReferidos: boolean }) {
  const [open, setOpen] = useState(false)
  const [visto, setVisto] = useState(true)
  const asideRef = useRef<HTMLElement | null>(null)
  const triggerRef = useRef<HTMLButtonElement | null>(null)
  const firstRef = useRef<HTMLAnchorElement | null>(null)
  const menuId = useId()
  const {
    position,
    side,
    isDragging,
    hasMoved,
    lastDragEndRef,
    elementRef,
    onPointerDown,
    onPointerMove,
    onPointerUp,
  } = useDraggableSnap()

  useEffect(() => {
    try {
      setVisto(localStorage.getItem(REFERIDOS_VISTO_KEY) === '1')
    } catch {
      setVisto(false)
    }
  }, [showReferidos])

  useEffect(() => {
    setOpen(false)
  }, [showReferidos])

  useEffect(() => {
    if (isDragging) setOpen(false)
  }, [isDragging])

  useEffect(() => {
    if (!open) return
    firstRef.current?.focus()
    const close = () => setOpen(false)
    const onPointerDownDoc = (e: PointerEvent) => {
      if (!asideRef.current?.contains(e.target as Node)) close()
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== 'Escape') return
      close()
      triggerRef.current?.focus()
    }
    document.addEventListener('pointerdown', onPointerDownDoc)
    document.addEventListener('keydown', onKey)
    document.addEventListener('scroll', close, { capture: true, passive: true })
    window.addEventListener('resize', close)
    return () => {
      document.removeEventListener('pointerdown', onPointerDownDoc)
      document.removeEventListener('keydown', onKey)
      document.removeEventListener('scroll', close, { capture: true })
      window.removeEventListener('resize', close)
    }
  }, [open])

  if (!position) return null

  const alignLeft = side === 'left'
  const opensDown = position.y + 28 < window.innerHeight / 2
  const handleClick = (e: React.MouseEvent<HTMLButtonElement>) => {
    if (e.detail !== 0 && (hasMoved || Date.now() - lastDragEndRef.current < 300)) {
      e.preventDefault()
      e.stopPropagation()
      return
    }
    setOpen((v) => !v)
  }

  return (
    <>
      <style>{CSS}</style>
      <aside
        ref={(el) => {
          asideRef.current = el
          elementRef.current = el as HTMLDivElement | null
        }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        className={`fixed z-40 h-14 w-14 touch-none select-none ${isDragging ? 'cursor-grabbing' : 'cursor-grab'}`}
        style={{
          left: `${position.x}px`,
          top: `${position.y}px`,
          transition: isDragging ? 'none' : 'left 0.35s var(--ease-out-strong), top 0.2s ease-out',
          opacity: isDragging ? 0.92 : 1,
        }}
      >
        <button
          ref={triggerRef}
          type="button"
          onClick={handleClick}
          draggable={false}
          aria-expanded={open}
          aria-controls={open ? menuId : undefined}
          aria-label={
            open
              ? 'Cerrar accesos rápidos'
              : `Abrir accesos rápidos: Conta Vic${showReferidos ? ' y Referidos' : ''}`
          }
          className="ui-press relative flex h-14 w-14 items-center justify-center rounded-full bg-[var(--brand-500)] text-[var(--on-brand)] shadow-[var(--sh-brand)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--ring)]"
        >
          <span className="fa-icono flex" style={{ transform: open ? 'rotate(90deg)' : 'none' }}>
            {open ? <X size={24} /> : <Bot size={24} />}
          </span>
          {showReferidos && !visto && (
            <span className="absolute -right-0.5 -top-0.5 flex h-2.5 w-2.5">
              <span className="fa-anillo absolute inline-flex h-full w-full rounded-full bg-[var(--brand-400)]" />
              <span className="relative inline-flex h-2.5 w-2.5 rounded-full border-2 border-[var(--card)] bg-[var(--brand-400)]" />
            </span>
          )}
        </button>
        {open && (
          <div
            id={menuId}
            role="group"
            aria-label="Accesos rápidos"
            onPointerDown={(e) => e.stopPropagation()}
            className={`absolute flex gap-2.5 ${opensDown ? 'top-full mt-3 flex-col' : 'bottom-full mb-3 flex-col-reverse'} ${alignLeft ? 'left-0 items-start' : 'right-0 items-end'}`}
          >
            <FloatingActionItems
              alignLeft={alignLeft}
              visto={visto}
              showReferidos={showReferidos}
              onClose={() => setOpen(false)}
              firstRef={firstRef}
              onReferidos={() => {
                setOpen(false)
                go('referidos')
              }}
            />
          </div>
        )}
      </aside>
    </>
  )
}
