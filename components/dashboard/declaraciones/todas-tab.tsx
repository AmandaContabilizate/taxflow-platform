'use client'

import { useState } from 'react'
import { getAllDeclarations } from '@/features/declarations/actions/getAllDeclarations.action'
import { useRfcStore } from '@/features/taxpayers/stores/rfcStore'
import type { ClientDeclarationSubject } from '@/features/declarations/types'
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { Card, Divider } from '../ui'
import { DeclarationComments } from './declaration-comments'
import { DeclarationYearGroups } from './declaration-year-groups'
import { groupByYearAndRegime } from './group-declarations'
import { TodasRow } from './todas-row'
import {
  DeclarationFilters,
  TabEmpty,
  TabError,
  TabLoading,
  kindFacet,
  presentationFacet,
  statusFacet,
  useDeclarationFilters,
  useRfcResource,
  withoutUnknownStatus,
} from './parts'

interface CurrentUser {
  userId: string
  fullName: string
}

interface Props {
  onViewDetail: (subject: ClientDeclarationSubject) => void
  currentUser: CurrentUser
}

export function TodasTab({ onViewDetail, currentUser }: Props) {
  const state = useRfcResource(getAllDeclarations)
  const { selectedRfcInfo } = useRfcStore()
  const [commentFor, setCommentFor] = useState<number | null>(null)

  const items = state.status === 'ready' ? withoutUnknownStatus(state.data.items) : []
  const commentItem = commentFor != null ? items.find((d) => d.declarationId === commentFor) : undefined
  const commentClosed = commentItem?.statusCode === 'RegimeCancelled' || commentItem?.statusCode === 'CommercialCancelled'
  const { filtered, filters } = useDeclarationFilters(items, [statusFacet, kindFacet, presentationFacet])
  const groups = groupByYearAndRegime(filtered)

  if (state.status === 'loading') return <TabLoading label="Cargando tus declaraciones…" />
  if (state.status === 'error') return <TabError message={state.message} />

  if (items.length === 0) {
    return <TabEmpty message="No tienes declaraciones registradas." />
  }

  return (
    <>
      <DeclarationFilters {...filters} />

      <Card>
        <div className="px-5 py-4">
          <div className="text-[15px] font-extrabold" style={{ color: 'var(--ink-900)' }}>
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
                rfc={selectedRfcInfo?.rfc ?? (state.status === 'ready' ? state.data.rfc : '')}
                legalName={selectedRfcInfo?.legalName ?? ''}
                onComments={setCommentFor}
                onViewDetail={onViewDetail}
              />
            )}
          />
        )}
      </Card>

      <Sheet open={commentFor != null} onOpenChange={(open) => !open && setCommentFor(null)}>
        <SheetContent side="right" className="w-full sm:max-w-md flex flex-col gap-4 p-5">
          <SheetHeader className="p-0">
            <SheetTitle>Comentarios</SheetTitle>
          </SheetHeader>
          {commentFor != null && (
            <DeclarationComments declarationId={commentFor} currentUser={currentUser} closed={commentClosed} />
          )}
        </SheetContent>
      </Sheet>
    </>
  )
}
