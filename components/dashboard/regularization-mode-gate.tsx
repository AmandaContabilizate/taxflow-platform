'use client'

import { useState } from 'react'
import { AlertTriangle } from 'lucide-react'
import {
  AlertDialog,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from '@/components/ui/alert-dialog'
import { Button } from '@/components/ui/button'
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group'
import { registerRegularizationChoice } from '@/features/account/actions/registerRegularizationChoice.action'
import { usePendingRegularizationChoices } from '@/features/account/hooks/usePendingRegularizationChoices'
import type { HeldRegularizationMonth, PendingRegularizationChoice, RegularizationMode } from '@/features/account/types'
import { useTutorial } from './tutorial/TutorialProvider'

const MONTH_NAMES = [
  'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
  'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre',
]

const monthLabel = (m: HeldRegularizationMonth) => `${MONTH_NAMES[m.month - 1] ?? `Mes ${m.month}`} ${m.fiscalYear}`

/** "Enero 2025" o "Enero 2025 a Junio 2025 (6 meses)". */
function monthsSummary(months: HeldRegularizationMonth[]): string {
  const sorted = [...months].sort((a, b) => a.fiscalYear - b.fiscalYear || a.month - b.month)
  if (sorted.length === 0) return ''
  if (sorted.length === 1) return monthLabel(sorted[0])
  return `${monthLabel(sorted[0])} a ${monthLabel(sorted[sorted.length - 1])} (${sorted.length} meses)`
}

/**
 * Diálogo NO cerrable del modo secuencial (régimen 612). Tras comprar regularizaciones que dependen unas de otras,
 * nada avanza hasta que el contribuyente elige entre "esperar" (mes por mes) y "de golpe". La elección es
 * DEFINITIVA (el back responde 409 a una segunda). Se monta una sola vez, dentro de TutorialProvider y de la caché
 * del dashboard; con el tutorial activo espera su turno.
 */
export function RegularizationModeGate({ enabled = true }: { enabled?: boolean }) {
  const tutorial = useTutorial()
  const { pending, refetch } = usePendingRegularizationChoices(enabled)

  const current = pending[0]
  const open = enabled && !!current && !tutorial?.busy
  if (!current) return null

  return (
    <AlertDialog open={open}>
      <AlertDialogContent
        // Sin salida: ni Escape ni clic fuera. Solo se cierra al elegir (la lista pendiente queda vacía).
        onEscapeKeyDown={(e) => e.preventDefault()}
        className="max-h-[90vh] overflow-y-auto sm:max-w-xl"
      >
        <ChoiceForm
          key={`${current.saleId}-${current.taxRegimeId}`}
          choice={current}
          remaining={pending.length}
          onDone={() => void refetch()}
        />
      </AlertDialogContent>
    </AlertDialog>
  )
}

function ChoiceForm({
  choice,
  remaining,
  onDone,
}: {
  choice: PendingRegularizationChoice
  remaining: number
  onDone: () => void
}) {
  const [mode, setMode] = useState<RegularizationMode>('Sequential')
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const confirm = async () => {
    setSaving(true)
    setError(null)
    const res = await registerRegularizationChoice(choice.saleId, choice.taxRegimeId, mode)
    if (res.success || res.error.alreadyMade) {
      // Ya elegida (aquí o en otra pestaña): se refresca la lista y el diálogo desaparece o pasa a la siguiente.
      onDone()
    } else {
      setError(res.error.message)
    }
    setSaving(false)
  }

  const regime = choice.taxRegimeName || 'este régimen'

  return (
    <>
      <AlertDialogHeader>
        <AlertDialogTitle>¿Cómo presentamos tus declaraciones atrasadas?</AlertDialogTitle>
        <AlertDialogDescription>
          Compraste declaraciones atrasadas de {regime}: <strong>{monthsSummary(choice.months)}</strong>. Mientras no
          elijas, no avanzamos con ninguna.
          {remaining > 1 && ` (Tienes ${remaining} elecciones pendientes.)`}
        </AlertDialogDescription>
      </AlertDialogHeader>

      <RadioGroup value={mode} onValueChange={(v) => setMode(v as RegularizationMode)} className="gap-3">
        <label
          htmlFor="reg-mode-seq"
          className="flex cursor-pointer gap-3 rounded-md border p-3 has-[[data-state=checked]]:border-primary"
        >
          <RadioGroupItem id="reg-mode-seq" value="Sequential" className="mt-1" />
          <span className="grid gap-1 text-sm">
            <span className="font-medium">Esperar a que cada mes se presente y pague (recomendado)</span>
            <span className="text-muted-foreground">
              Presentamos mes por mes. Cada mes arranca cuando el anterior ya quedó presentado y, si resultó saldo a
              pagar, pagado. En {regime} los saldos del SAT de un mes alimentan el cálculo del siguiente, por eso es la
              opción más segura. Si un mes no se paga, tendrás que comprar la complementaria de ese periodo para
              continuar.
            </span>
          </span>
        </label>
        <label
          htmlFor="reg-mode-all"
          className="flex cursor-pointer gap-3 rounded-md border p-3 has-[[data-state=checked]]:border-primary"
        >
          <RadioGroupItem id="reg-mode-all" value="AllAtOnce" className="mt-1" />
          <span className="grid gap-1 text-sm">
            <span className="font-medium">Presentar todas de golpe</span>
            <span className="text-muted-foreground">
              Presentamos todos los meses de inmediato. Es más rápido, pero el cálculo de cada mes puede no reflejar los
              saldos de los anteriores, sobre todo si hay saldo a favor.
            </span>
          </span>
        </label>
      </RadioGroup>

      <div
        className="flex items-start gap-2 rounded-md p-3 text-sm"
        style={{ background: 'var(--amber-soft)' }}
        role="note"
      >
        <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden />
        <span>Esta elección es definitiva: no se puede cambiar después.</span>
      </div>

      {error && (
        <p role="alert" className="text-destructive text-sm">
          {error}
        </p>
      )}

      <AlertDialogFooter>
        {/* Button y no AlertDialogAction: la acción de Radix cerraría el diálogo antes de confirmar el guardado. */}
        <Button onClick={() => void confirm()} disabled={saving}>
          {saving ? 'Guardando…' : 'Confirmar elección'}
        </Button>
      </AlertDialogFooter>
    </>
  )
}
