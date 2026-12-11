export const SPECIAL_DOWNLOAD_CLAIM = 'Operaciones.RunSpecialDownload'

export const SPECIAL_DOWNLOAD_INVOICE_TYPES = ['Invoice', 'Withholdings'] as const
export const SPECIAL_DOWNLOAD_DIRECTIONS = ['Issued', 'Received'] as const

export type SpecialDownloadInvoiceType = (typeof SPECIAL_DOWNLOAD_INVOICE_TYPES)[number]
export type SpecialDownloadDirection = (typeof SPECIAL_DOWNLOAD_DIRECTIONS)[number]
export type SpecialDownloadAttemptStatus = 'Awaiting' | 'Enqueued' | 'Running' | 'Completed' | 'Failed' | 'Aborted'

export const INVOICE_TYPE_LABEL: Record<SpecialDownloadInvoiceType, string> = {
  Invoice: 'Facturas',
  Withholdings: 'Retenciones',
}

export const DIRECTION_LABEL: Record<SpecialDownloadDirection, string> = {
  Issued: 'Emitidas',
  Received: 'Recibidas',
}

export interface SpecialDownloadsError {
  statusCode: number
  message: string
  code?: string
}

export interface SpecialDownloadTaxpayer {
  rfc: string
  found: boolean
  name: string | null
  hasCiec: boolean
  hasFiel: boolean
  canDownload: boolean
}

export interface CreateSpecialDownloadResult {
  id: number
  items: {
    invoiceType: SpecialDownloadInvoiceType
    direction: SpecialDownloadDirection
    taskAttemptId: number | null
  }[]
}

export interface SpecialDownloadDetail {
  invoiceType: SpecialDownloadInvoiceType
  direction: SpecialDownloadDirection
  attemptStatus: SpecialDownloadAttemptStatus | null
  observations: string | null
}

export interface SpecialDownloadRow {
  id: number
  rfc: string
  taxpayerName: string | null
  startDate: string
  endDate: string
  requestedAt: string
  requestedByName: string | null
  requestedByEmail: string | null
  details: SpecialDownloadDetail[]
}

export interface SpecialDownloadsPage {
  items: SpecialDownloadRow[]
  total: number
  page: number
  pageSize: number
}
