type FilaConIva = { ivaAmount: number | string | null; paymentMethodCode: string | null }

// El IVA de una factura PPD se acredita con su complemento de pago (regla del clasificador, 077bc67):
// sumar la PPD y su P contaría el mismo IVA dos veces.
export function sumaIvaSinPpd<T extends FilaConIva>(items: T[], esIngreso: (fila: T) => boolean): number {
  return items.reduce(
    (acc, i) => (esIngreso(i) && i.paymentMethodCode === 'PPD' ? acc : acc + (Number(i.ivaAmount) || 0)),
    0,
  )
}
