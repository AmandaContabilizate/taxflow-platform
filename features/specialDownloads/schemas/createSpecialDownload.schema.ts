import { z } from "zod";
import { SPECIAL_DOWNLOAD_DIRECTIONS, SPECIAL_DOWNLOAD_INVOICE_TYPES } from "../types";

export const RFC_PATTERN = /^[A-Z&Ñ]{3,4}\d{6}[A-Z\d]{3}$/;
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

export const normalizeRfc = (value: string) => value.trim().toUpperCase();

export const specialDownloadRfcSchema = z
  .string()
  .transform(normalizeRfc)
  .pipe(z.string().regex(RFC_PATTERN, "Escribe el RFC completo (12 o 13 caracteres)."));

export const createSpecialDownloadSchema = z
  .object({
    rfc: specialDownloadRfcSchema,
    startDate: z.string().regex(ISO_DATE, "Elige la fecha de inicio."),
    endDate: z.string().regex(ISO_DATE, "Elige la fecha de fin."),
    invoiceTypes: z.array(z.enum(SPECIAL_DOWNLOAD_INVOICE_TYPES)).min(1, "Elige facturas, retenciones o ambas."),
    directions: z.array(z.enum(SPECIAL_DOWNLOAD_DIRECTIONS)).min(1, "Elige emitidas, recibidas o ambas."),
  })
  .refine((v) => v.endDate >= v.startDate, {
    message: "La fecha de fin no puede ser anterior a la de inicio.",
    path: ["endDate"],
  });

export type CreateSpecialDownloadInput = z.input<typeof createSpecialDownloadSchema>;
