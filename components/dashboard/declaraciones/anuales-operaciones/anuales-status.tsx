import { Badge, type BadgeKind } from '../../ui'

const KINDS: Record<number, [BadgeKind, string]> = {
  1: ['amber', 'Pendiente'],
  2: ['amber', 'En proceso'],
  3: ['brand', 'Presentada'],
  4: ['danger', 'Cancelado'],
}

export function annualStatusBadge(statusId: number) {
  const [kind, label] = KINDS[statusId] ?? ['default', 'Desconocido']
  return <Badge kind={kind}>{label}</Badge>
}
