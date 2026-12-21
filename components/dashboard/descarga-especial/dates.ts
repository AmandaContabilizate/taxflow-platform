const MX_TZ = 'America/Mexico_City'

const mxDayFmt = new Intl.DateTimeFormat('en-CA', {
  timeZone: MX_TZ,
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
})

const mxDateTimeFmt = new Intl.DateTimeFormat('es-MX', {
  timeZone: MX_TZ,
  day: '2-digit',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
})

export const todayMx = () => mxDayFmt.format(new Date())

export const fmtMxDateTime = (iso: string | null | undefined) => {
  if (!iso) return '—'
  const date = new Date(iso)
  return Number.isNaN(date.getTime()) ? '—' : mxDateTimeFmt.format(date)
}
