'use client'

import { ArrowLeft } from 'lucide-react'
import { EstadosCuentaPanel } from '../empresa/estados-cuenta'
import type { GoFn } from '../types'

/**
 * Facturación de mi empresa (spec §5.5): estados de cuenta mensuales, liga de pago de Stripe o transferencia.
 * Desde 2026-12-08 no está en el menú lateral: se llega desde la tarjeta "Mi empresa" de Mi cuenta, por eso
 * lleva el botón de regreso (mismo patrón que Configuración › Preferencias generales).
 */
export function EmpresaFacturacionScreen({ partnershipId, go }: { partnershipId?: number; go?: GoFn } = {}) {
  return (
    <div className="flex flex-col gap-5 max-w-full">
      {go && (
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={() => go('cuenta')}
            className="w-9 h-9 rounded-xl flex items-center justify-center transition hover:opacity-80 active:scale-[0.97]"
            style={{ background: 'var(--ink-50)', color: 'var(--ink-700)', border: '1px solid var(--border)' }}
            aria-label="Volver a Mi cuenta"
          >
            <ArrowLeft size={16} />
          </button>
          <div className="text-[13px] font-bold" style={{ color: 'var(--ink-700)' }}>
            Mi cuenta
          </div>
        </div>
      )}
      <EstadosCuentaPanel mode="empresa" partnershipId={partnershipId} />
    </div>
  )
}
