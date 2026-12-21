'use client'

import { CloudDownload } from 'lucide-react'
import type { MouseEvent as ReactMouseEvent } from 'react'
import { specialDownloadPrefillPatch } from '../descarga-especial/prefill'
import { useHasPermission } from '../permissions'
import { buildUrl, useUrlState } from '../url-state'
import { SPECIAL_DOWNLOAD_CLAIM } from '@/features/specialDownloads/types'

interface Props {
  rfc: string
  fiscalYear: number | null | undefined
  periodValueId: number | null | undefined
}

/** Clic izquierdo simple navega en la SPA; Ctrl/Cmd/Shift/clic central dejan que el navegador abra otra pestaña. */
function handlePlainLeftClick(e: ReactMouseEvent, onOpen: () => void) {
  if (e.button === 0 && !e.ctrlKey && !e.metaKey && !e.shiftKey && !e.altKey) {
    e.preventDefault()
    onOpen()
  }
}

/**
 * "Solicitar descarga": enlace a Descarga especial con el RFC y el mes de la declaración precargados.
 * Sin el claim `Operaciones.RunSpecialDownload` no se pinta (la pantalla destino no se abriría).
 */
export function SolicitarDescargaLink({ rfc, fiscalYear, periodValueId }: Props) {
  const puede = useHasPermission(SPECIAL_DOWNLOAD_CLAIM)
  const { params, setParams, pathname } = useUrlState()

  if (!puede || !rfc) return null

  const patch = specialDownloadPrefillPatch({ rfc, fiscalYear, periodValueId })

  return (
    <a
      href={buildUrl(patch, pathname, params.toString())}
      onClick={(e) =>
        handlePlainLeftClick(e, () => {
          setParams(patch)
          window.scrollTo(0, 0)
        })
      }
      title="Abre Descarga especial con el RFC y el mes de esta declaración ya capturados"
      className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-[13px] font-bold transition hover:opacity-95 active:scale-[0.98]"
      style={{ background: 'var(--card)', border: '1px solid var(--border-strong)', color: 'var(--foreground)' }}
    >
      <CloudDownload size={15} />
      Solicitar descarga
    </a>
  )
}
