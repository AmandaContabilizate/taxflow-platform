import { filingLabel } from '../declaraciones/parts'
import { Badge } from '../ui'

export function PresentacionCell({ complementNumber }: { complementNumber?: number | null }) {
  return (complementNumber ?? 0) > 0 ? <Badge kind="sky">{filingLabel(complementNumber)}</Badge> : <>{filingLabel(complementNumber)}</>
}
