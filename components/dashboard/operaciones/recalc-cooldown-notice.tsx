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

export function RecalcCooldownNotice({ iaEnPausa }: { iaEnPausa: RecalculateAvailability | null }) {
  if (!iaEnPausa) return null
  const desde = disponibleDesde(iaEnPausa.disponibleDesdeUtc)
  return (
    <InlineNotice>
      Esta declaración ya usó Claude en las últimas {iaEnPausa.horasEntreRecalculos} horas. Puedes recalcular: se usan las
      reglas y lo que Claude ya clasificó; lo que todavía necesite a Claude quedará pendiente
      {desde && <> hasta las {desde}</>}.
    </InlineNotice>
  )
}
