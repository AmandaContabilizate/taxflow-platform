'use client'

import { ModoRegularizacionView, READ_REGULARIZATION_MODE_CLAIM } from '../modo-regularizacion/modo-regularizacion-view'
import { PurchasedDeclarations } from '../operaciones/purchased-declarations'
import { useHasPermission } from '../permissions'
import { Tabs } from '../ui'
import { useUrlState } from '../url-state'

interface CurrentUser {
  userId: string
  fullName: string
}

const VISTAS = ['Declaraciones', 'Modo de regularización']

/**
 * Centro de operaciones: las declaraciones compradas y, al FINAL, la pestaña "Modo de regularización" (Servicio a
 * cliente, ModuleKey `operaciones/modo-regularizacion`). Sin el permiso de lectura no hay pestañas: la pantalla es la de
 * siempre. Con él se elige con pestañas (`vista=modo-regularizacion` en la URL).
 */
export function OperacionesScreen({
  currentUser,
  permissions = [],
}: {
  currentUser: CurrentUser
  permissions?: string[]
}) {
  const { params, setParams } = useUrlState()
  const canSeeModes = useHasPermission(READ_REGULARIZATION_MODE_CLAIM)

  const declarations = <PurchasedDeclarations mode="all" currentUser={currentUser} permissions={permissions} />
  if (!canSeeModes) return declarations

  const vista = params.get('vista') === 'modo-regularizacion' ? 1 : 0
  return (
    <div className="flex flex-col gap-4 max-w-full">
      <Tabs
        items={VISTAS}
        active={vista}
        onChange={(i) => setParams({ vista: i === 1 ? 'modo-regularizacion' : null }, { replace: true })}
      />
      {vista === 1 ? <ModoRegularizacionView /> : declarations}
    </div>
  )
}
