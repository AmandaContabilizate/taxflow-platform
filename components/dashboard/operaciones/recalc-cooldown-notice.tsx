import type { RecalculateAvailability } from '@/features/declarations/types'
import { InlineNotice } from './parts-612'

const horaMexico = new Intl.DateTimeFormat('es-MX', {
  timeZone: 'America/Mexico_City',
  hour: '2-digit',
  minute: '2-digit',
  hourCycle: 'h23',
})
const diaMexico = new Intl.DateTimeFormat('es-MX', {
  timeZone: 'America/Mexico_City',
  day: '2-digit',
  month: '2-digit',
})

export function disponibleDesde(iso: string | null): string | null {
  if (!iso) return null
  const fecha = new Date(iso)
  if (Number.isNaN(fecha.getTime())) return null
  const hora = horaMexico.format(fecha)
  return diaMexico.format(fecha) === diaMexico.format(new Date()) ? hora : `${diaMexico.format(fecha)} ${hora}`
}

export function RecalcCooldownNotice({ cooldown }: { cooldown: RecalculateAvailability | null }) {
  if (!cooldown) return null
  const desde = disponibleDesde(cooldown.disponibleDesdeUtc)
  return (
    <InlineNotice>
      Para evitar costos excesivos en Claude, esta declaración solo se puede recalcular una vez cada{' '}
      {cooldown.horasEntreRecalculos} horas.
      {desde && <> Disponible a partir de las {desde}.</>}
    </InlineNotice>
  )
}
