/**
 * Aplicación destino del SSO de aliados: valor del parámetro `system` en
 * `/public/validate` y `/public/signout` (Catalogs.SystemsOrigin). Mismos valores en STG y PROD.
 */
export type SsoSystem = 2 | 4

export const DEFAULT_SSO_SYSTEM: SsoSystem = 4

export const SSO_SYSTEMS: { value: SsoSystem; label: string; hint: string }[] = [
  {
    value: 4,
    label: 'Contabilízate (Taxflow) · system=4',
    hint: 'Portal web de personas: diagnóstico, declaraciones y «Mi plan». Es el destino recomendado si no sabe cuál usar.',
  },
  {
    value: 2,
    label: 'Godín (Empleados) · system=2',
    hint: 'Asalariados: su declaración anual y sus deducciones personales. Las pantallas de llegada (screen) no aplican.',
  },
]
