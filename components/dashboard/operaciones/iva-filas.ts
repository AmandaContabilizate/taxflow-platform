type FilaConIva = { ivaAmount: number | string | null; ivaEnComplementos?: boolean }

// El IVA de una factura PPD se acredita con su complemento de pago (regla del clasificador, 077bc67):
// sumar la PPD y su P contaría el mismo IVA dos veces. Solo se quitan las que el back marca
// (su P de la misma lista trae IVA); un back sin el campo no excluye nada.
export function sumaIvaSinPpd<T extends FilaConIva>(items: T[]): number {
  return items.reduce((acc, i) => (i.ivaEnComplementos ? acc : acc + (Number(i.ivaAmount) || 0)), 0)
}
