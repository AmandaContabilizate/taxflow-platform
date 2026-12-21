'use client'

import { Check, Copy, KeyRound, Loader2, X } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { generatePartnershipSignupCode } from '@/features/partners/actions/generatePartnershipSignupCode.action'
import { getPartnershipSignupCodes } from '@/features/partners/actions/getPartnershipSignupCodes.action'
import { revokePartnershipSignupCode } from '@/features/partners/actions/revokePartnershipSignupCode.action'
import type { GeneratedPartnershipSignupCode, PartnershipSignupCode, PartnershipSignupCodeStatus } from '@/features/partners/types'
import { PUBLIC_ROUTES } from '@/lib/routes'
import { MONO } from '../constants'
import { Badge, type BadgeKind } from '../ui'

const EXPIRY_OPTIONS = [1, 3, 7, 14, 30]
const DEFAULT_EXPIRY = 7

const STATUS_BADGE: Record<PartnershipSignupCodeStatus, { kind: BadgeKind; label: string }> = {
  vigente: { kind: 'brand', label: 'Vigente' },
  canjeado: { kind: 'sky', label: 'Canjeado' },
  vencido: { kind: 'default', label: 'Vencido' },
  revocado: { kind: 'danger', label: 'Revocado' },
}

const fecha = (iso: string | null) =>
  iso ? new Date(iso).toLocaleString('es-MX', { dateStyle: 'medium', timeStyle: 'short' }) : '—'

const inputStyle = { background: 'var(--input)', border: '1px solid var(--border)', color: 'var(--foreground)' } as const

/**
 * Código de alta del administrador (claim GerenciaComercial.CreatePartnershipSignupCode): el ejecutivo genera un
 * código de un solo uso, se lo manda al aliado y el aliado crea su propio usuario administrador de esta empresa en
 * /auth/alta-aliado. El código completo solo se ve al generarlo (el backend guarda su hash). Si el backend responde
 * 403 (sin permiso) o 404 (función apagada en el ambiente), la tarjeta no se pinta.
 */
export const SignupCodeCard = ({ partnershipId, partnershipName }: { partnershipId: number; partnershipName: string }) => {
  const [hidden, setHidden] = useState(false)
  const [codes, setCodes] = useState<PartnershipSignupCode[]>([])
  const [loading, setLoading] = useState(true)
  const [days, setDays] = useState(DEFAULT_EXPIRY)
  const [generating, setGenerating] = useState(false)
  const [generated, setGenerated] = useState<GeneratedPartnershipSignupCode | null>(null)
  const [copied, setCopied] = useState<'code' | 'link' | 'message' | null>(null)
  const [revokingId, setRevokingId] = useState<number | null>(null)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async () => {
    const res = await getPartnershipSignupCodes(partnershipId)
    setLoading(false)
    if (!res.success) {
      if (res.error.statusCode === 403 || res.error.statusCode === 404) {
        setHidden(true)
        return
      }
      setError(res.error.message)
      return
    }
    setCodes(res.value)
  }, [partnershipId])

  useEffect(() => {
    void load()
  }, [load])

  if (hidden) return null

  const link = generated ? `${window.location.origin}${PUBLIC_ROUTES.PARTNER_SIGNUP}?codigo=${encodeURIComponent(generated.code)}` : ''
  const message = generated
    ? `Hola. Para crear tu usuario administrador de ${partnershipName} en Contabilízate, entra a ${link} ` +
      `(o captura el código ${generated.code}). El código es de un solo uso y vence el ${fecha(generated.expiresAt)}. ` +
      'Te pediremos confirmar tu correo con un código de 6 dígitos.'
    : ''

  const handleGenerate = async () => {
    if (generating) return
    setGenerating(true)
    setError(null)
    setCopied(null)
    const res = await generatePartnershipSignupCode({ partnershipId, expiresInDays: days })
    setGenerating(false)
    if (!res.success) {
      setError(res.error.message)
      return
    }
    setGenerated(res.value)
    void load()
  }

  const handleCopy = async (what: 'code' | 'link' | 'message') => {
    if (!generated) return
    const text = what === 'code' ? generated.code : what === 'link' ? link : message
    try {
      await navigator.clipboard.writeText(text)
      setCopied(what)
    } catch {
      setError('No se pudo copiar; selecciona el texto y cópialo a mano.')
    }
  }

  const handleRevoke = async (code: PartnershipSignupCode) => {
    if (revokingId !== null) return
    if (!window.confirm(`¿Revocar el código …${code.codeLast4}? Ya no se podrá usar.`)) return
    setRevokingId(code.id)
    setError(null)
    const res = await revokePartnershipSignupCode(code.id)
    setRevokingId(null)
    if (!res.success) {
      setError(res.error.message)
      return
    }
    if (generated?.id === code.id) setGenerated(null)
    void load()
  }

  return (
    <section className="p-4 rounded-xl flex flex-col gap-3" style={{ background: 'var(--ink-50)', border: '1px solid var(--border)' }}>
      <div>
        <div className="text-[13px] font-bold flex items-center gap-2" style={{ color: 'var(--ink-900)' }}>
          <KeyRound size={15} /> Código de alta del administrador
        </div>
        <p className="text-[12px] mt-1" style={{ color: 'var(--ink-500)' }}>
          Genera un código de un solo uso y mándaselo al aliado: con él crea su propio usuario administrador de {partnershipName}. Si necesita más usuarios, ese administrador los da de alta desde Usuarios de mi empresa.
        </p>
      </div>

      {error && (
        <div className="p-3 rounded-xl text-[13px]" style={{ background: 'var(--danger-soft)', color: 'var(--danger-ink)' }}>
          {error}
        </div>
      )}

      <div className="flex flex-wrap items-end gap-2">
        <label className="flex flex-col gap-1">
          <span className="text-[12px] font-bold" style={{ color: 'var(--ink-700)' }}>Vigencia</span>
          <select value={days} onChange={(e) => setDays(Number(e.target.value))} className="px-3 py-2 rounded-lg text-[13px] outline-none cursor-pointer" style={inputStyle}>
            {EXPIRY_OPTIONS.map((d) => (
              <option key={d} value={d}>{d === 1 ? '1 día' : `${d} días`}</option>
            ))}
          </select>
        </label>
        <button type="button" onClick={() => void handleGenerate()} disabled={generating} className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full text-[13px] font-bold cursor-pointer disabled:opacity-50" style={{ background: 'var(--primary)', color: 'var(--primary-foreground)' }}>
          {generating ? <Loader2 size={14} className="animate-spin" /> : <KeyRound size={14} />} Generar código
        </button>
      </div>

      {generated && (
        <div className="p-3 rounded-xl flex flex-col gap-2.5" style={{ background: 'var(--card)', border: '1px solid var(--border)' }}>
          <div className="text-[12px]" style={{ color: 'var(--ink-500)' }}>
            Cópialo ahora: por seguridad no se vuelve a mostrar completo. Vence el {fecha(generated.expiresAt)}.
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <code className="text-[17px] font-bold tracking-wider px-3 py-1.5 rounded-lg" style={{ ...MONO, background: 'var(--brand-50)', color: 'var(--brand-900)' }}>
              {generated.code}
            </code>
            <CopyButton label="Copiar código" done={copied === 'code'} onClick={() => void handleCopy('code')} />
            <CopyButton label="Copiar liga" done={copied === 'link'} onClick={() => void handleCopy('link')} />
            <CopyButton label="Copiar mensaje" done={copied === 'message'} onClick={() => void handleCopy('message')} />
          </div>
          <p className="text-[12px] break-words" style={{ color: 'var(--ink-700)' }}>{message}</p>
        </div>
      )}

      {loading ? (
        <div className="text-[12.5px] flex items-center gap-2" style={{ color: 'var(--ink-500)' }}>
          <Loader2 size={14} className="animate-spin" /> Cargando códigos…
        </div>
      ) : codes.length > 0 && (
        <div className="overflow-x-auto">
          <table className="w-full text-[12.5px]">
            <thead>
              <tr style={{ color: 'var(--ink-500)' }}>
                <th className="text-left font-bold py-1.5 pr-3">Código</th>
                <th className="text-left font-bold py-1.5 pr-3">Estatus</th>
                <th className="text-left font-bold py-1.5 pr-3">Vence</th>
                <th className="text-left font-bold py-1.5 pr-3">Generado por</th>
                <th className="text-left font-bold py-1.5 pr-3">Canjeado por</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {codes.map((c) => {
                const badge = STATUS_BADGE[c.status] ?? STATUS_BADGE.vencido
                return (
                  <tr key={c.id} style={{ borderTop: '1px solid var(--border)', color: 'var(--ink-900)' }}>
                    <td className="py-2 pr-3" style={MONO}>…{c.codeLast4}</td>
                    <td className="py-2 pr-3"><Badge kind={badge.kind}>{badge.label}</Badge></td>
                    <td className="py-2 pr-3 whitespace-nowrap">{fecha(c.expiresAt)}</td>
                    <td className="py-2 pr-3 truncate max-w-[180px]" title={c.createdByEmail ?? ''}>{c.createdByEmail ?? '—'}</td>
                    <td className="py-2 pr-3 truncate max-w-[180px]" title={c.redeemedByEmail ?? ''}>
                      {c.redeemedByEmail ? `${c.redeemedByEmail} · ${fecha(c.redeemedAt)}` : '—'}
                    </td>
                    <td className="py-2 text-right">
                      {c.status === 'vigente' && (
                        <button type="button" onClick={() => void handleRevoke(c)} disabled={revokingId !== null} className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[12px] font-bold cursor-pointer disabled:opacity-50" style={{ background: 'var(--card)', color: 'var(--danger-ink)', border: '1px solid var(--border)' }}>
                          {revokingId === c.id ? <Loader2 size={12} className="animate-spin" /> : <X size={12} />} Revocar
                        </button>
                      )}
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  )
}

const CopyButton = ({ label, done, onClick }: { label: string; done: boolean; onClick: () => void }) => (
  <button type="button" onClick={onClick} className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full text-[12px] font-bold cursor-pointer" style={{ background: 'var(--card)', color: 'var(--foreground)', border: '1px solid var(--border)' }}>
    {done ? <Check size={12} /> : <Copy size={12} />} {done ? 'Copiado' : label}
  </button>
)
