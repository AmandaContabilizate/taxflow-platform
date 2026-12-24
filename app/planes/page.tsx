import { redirect } from 'next/navigation'
import { PROTECTED_ROUTES } from '@/lib/routes'

/**
 * Página legada retirada (24-dic). Mostraba un catálogo fijo (lib/plans.ts) sin revisar acceso SAT ni
 * régimen, y cobraba con `price_data` sin registrar la venta. Los planes se contratan en Mi plan, que usa el
 * catálogo del backend con la elegibilidad del contribuyente.
 */
export default function PlanesPage() {
  redirect(`${PROTECTED_ROUTES.DASHBOARD}?s=plan`)
}
