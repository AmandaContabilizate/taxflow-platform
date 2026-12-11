'use client'

import { SPECIAL_DOWNLOAD_CLAIM } from '@/features/specialDownloads/types'
import { SpecialDownloadForm } from '../descarga-especial/form'
import { SpecialDownloadHistory } from '../descarga-especial/history-table'
import { useHasPermission } from '../permissions'
import { Card, HelpBox, NoAccessState } from '../ui'

export function DescargaEspecialScreen() {
  const canUse = useHasPermission(SPECIAL_DOWNLOAD_CLAIM)

  if (!canUse) {
    return (
      <Card>
        <NoAccessState />
      </Card>
    )
  }

  return (
    <div className="flex flex-col gap-5">
      <HelpBox>
        Pide al SAT las <b>facturas</b> o <b>retenciones</b>, emitidas o recibidas, de un RFC en un rango de fechas. El
        RFC debe existir en nuestras cuentas y tener <b>CIEC válida</b> o <b>e.firma vigente</b>. Cada solicitud queda en
        el historial con quién la pidió. Es una descarga fuera del flujo natural: no cuenta en los chips de descargas y
        no sabemos cuándo termina.
      </HelpBox>
      <SpecialDownloadForm />
      <SpecialDownloadHistory />
    </div>
  )
}
