'use client'

import { useState } from 'react'
import { getAllDeclarations } from '@/features/declarations/actions/getAllDeclarations.action'
import { useRfcStore } from '@/features/taxpayers/stores/rfcStore'
import type { ClientDeclarationSubject } from '@/features/declarations/types'
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { DeclarationComments } from './declaration-comments'
import { TodasList } from './todas-list'
import {
  TabEmpty,
  TabError,
  TabLoading,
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

  if (state.status === 'loading') return <TabLoading label="Cargando tus declaraciones…" />
  if (state.status === 'error') return <TabError message={state.message} />

  if (items.length === 0) {
    return <TabEmpty message="No tienes declaraciones registradas." />
  }

  return (
    <>
      <TodasList
        items={items}
        rfc={selectedRfcInfo?.rfc ?? (state.status === 'ready' ? state.data.rfc : '')}
        legalName={selectedRfcInfo?.legalName ?? ''}
        onViewDetail={onViewDetail}
        onComments={setCommentFor}
      />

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
