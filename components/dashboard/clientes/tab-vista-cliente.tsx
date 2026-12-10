'use client'

import { Eye, RefreshCw } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { getAllDeclarationsEspejo } from '@/features/declarations/actions/getAllDeclarationsEspejo.action'
import type { AllDeclarationItem, ClientDeclarationSubject } from '@/features/declarations/types'
import { DISPLAY } from '../constants'
import { ClientDeclarationDetail } from '../declaraciones/client-declaration-detail'
import { TabEmpty, TabError, TabLoading, withoutUnknownStatus } from '../declaraciones/parts'
import { TodasList } from '../declaraciones/todas-list'
import { Card } from '../ui'

interface Props {
  taxpayerId: number
  legalName: string
}

type State =
  | { status: 'loading' }
  | { status: 'error'; message: string }
  | { status: 'ready'; items: AllDeclarationItem[]; rfc: string; at: Date }

/** Vista del cliente: la misma lista "Declaraciones → Todas" del cliente, en solo lectura. */
export function TabVistaCliente({ taxpayerId, legalName }: Props) {
  const [state, setState] = useState<State>({ status: 'loading' })
  const [detail, setDetail] = useState<ClientDeclarationSubject | null>(null)

  const load = useCallback(async () => {
    setState({ status: 'loading' })
    const res = await getAllDeclarationsEspejo(taxpayerId)
    if (res.success) {
      setState({ status: 'ready', items: withoutUnknownStatus(res.value.items), rfc: res.value.rfc, at: new Date() })
    } else setState({ status: 'error', message: res.error.message })
  }, [taxpayerId])

  useEffect(() => {
    void load()
  }, [load])

  const items = state.status === 'ready' ? state.items : []

  const firstName = legalName.split(' ')[0] ?? legalName

  // "Ver detalle": la MISMA pantalla de detalle del cliente, en solo lectura.
  if (detail) {
    return (
      <div className="flex flex-col gap-4">
        <div
          className="rounded-2xl px-4 py-2.5 flex items-center gap-2 text-[12.5px]"
          style={{ background: 'var(--ink-50)', border: '1px solid var(--border)', color: 'var(--ink-700)' }}
        >
          <Eye size={14} /> Detalle tal como lo ve {firstName} · solo lectura (sin acciones en su nombre)
        </div>
        <ClientDeclarationDetail declaration={detail} onBack={() => setDetail(null)} readOnly />
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-4">
      <Card>
        <div className="px-5 py-4 flex items-start gap-3 flex-wrap">
          <div
            className="w-10 h-10 rounded-2xl flex items-center justify-center flex-shrink-0"
            style={{ background: 'var(--ink-50)', color: 'var(--ink-700)', border: '1px solid var(--border)' }}
          >
            <Eye size={18} />
          </div>
          <div className="flex-1 min-w-0">
            <div className="text-[15px] font-extrabold" style={{ ...DISPLAY, color: 'var(--ink-900)' }}>
              Vista del cliente
            </div>
            <div className="text-[12.5px] mt-0.5" style={{ color: 'var(--ink-500)' }}>
              Lo que {firstName} ve hoy en <b>Declaraciones → Todas</b>, con sus mismas palabras, grupos y filtros.
              Solo lectura: aquí no se puede hacer nada en su nombre.
            </div>
          </div>
          <div className="flex items-center gap-2 text-[12px]" style={{ color: 'var(--ink-500)' }}>
            {state.status === 'ready' && (
              <span>
                Actualizado{' '}
                {state.at.toLocaleTimeString('es-MX', { hour: '2-digit', minute: '2-digit' })}
              </span>
            )}
            <button
              type="button"
              onClick={() => void load()}
              disabled={state.status === 'loading'}
              title="Volver a leer"
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-[12px] font-bold transition hover:opacity-90 disabled:opacity-50"
              style={{ background: 'var(--card)', border: '1px solid var(--border-strong)', color: 'var(--foreground)' }}
            >
              <RefreshCw size={14} className={state.status === 'loading' ? 'animate-spin' : undefined} />
              Actualizar
            </button>
          </div>
        </div>
      </Card>

      {state.status === 'loading' && <TabLoading label="Leyendo la vista del cliente…" />}
      {state.status === 'error' && <TabError message={state.message} />}
      {state.status === 'ready' && items.length === 0 && (
        <TabEmpty message="El cliente no tiene declaraciones registradas: su lista se ve vacía." />
      )}

      {state.status === 'ready' && items.length > 0 && (
        <TodasList items={items} rfc={state.rfc} legalName={legalName} taxpayerId={taxpayerId} onViewDetail={setDetail} />
      )}
    </div>
  )
}
