'use client'

import type { AllDeclarationItem, ClientDeclarationSubject } from '@/features/declarations/types'
import { DISPLAY } from '../constants'
import { Card, Divider } from '../ui'
import { DeclarationYearGroups } from './declaration-year-groups'
import { groupByYearAndRegime } from './group-declarations'
import { TodasRow } from './todas-row'
import {
  DeclarationFilters,
  kindFacet,
  presentationFacet,
  statusFacet,
  useDeclarationFilters,
} from './parts'

interface Props {
  items: AllDeclarationItem[]
  rfc: string
  legalName: string
  onViewDetail: (subject: ClientDeclarationSubject) => void
  onComments?: (declarationId: number) => void
  taxpayerId?: number
}

export function TodasList({ items, rfc, legalName, onViewDetail, onComments, taxpayerId }: Props) {
  const { filtered, filters } = useDeclarationFilters(items, [statusFacet, kindFacet, presentationFacet])
  const groups = groupByYearAndRegime(filtered)

  return (
    <>
      <DeclarationFilters {...filters} />

      <Card>
        <div className="px-5 py-4">
          <div className="text-[15px] font-extrabold" style={{ ...DISPLAY, color: 'var(--ink-900)' }}>
            {filtered.length} {filtered.length === 1 ? 'declaración' : 'declaraciones'}
          </div>
          <div className="text-[12.5px]" style={{ color: 'var(--ink-500)' }}>
            Historial completo, sin filtrar por acción pendiente
          </div>
        </div>
        <Divider />
        {filtered.length === 0 ? (
          <div className="text-center py-8">
            <div style={{ color: 'var(--ink-500)' }}>No hay declaraciones con esos filtros.</div>
          </div>
        ) : (
          <DeclarationYearGroups
            groups={groups}
            getKey={(d) => d.declarationId}
            renderItem={(d) => (
              <TodasRow
                d={d}
                rfc={rfc}
                legalName={legalName}
                onComments={onComments}
                onViewDetail={onViewDetail}
                taxpayerId={taxpayerId}
              />
            )}
          />
        )}
      </Card>
    </>
  )
}
