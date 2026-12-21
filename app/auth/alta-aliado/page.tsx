import { AltaAliadoClient } from "./alta-aliado-client";

/**
 * Alta de aliado con código: /auth/alta-aliado?codigo=ALTA-XXXX-XXXX-XXXX (la liga que manda el ejecutivo).
 * El aliado valida el código, captura sus datos, confirma su correo con 6 dígitos y entra como administrador
 * de la empresa del código. Pública (PUBLIC_NONAUTH_ROUTES). Spec: ContaboxPro.Backend/docs/spec-codigo-alta-aliados.md
 */
export default async function AltaAliadoPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { codigo } = await searchParams;
  const initialCode = typeof codigo === "string" ? codigo.slice(0, 40) : "";
  return <AltaAliadoClient initialCode={initialCode} />;
}
