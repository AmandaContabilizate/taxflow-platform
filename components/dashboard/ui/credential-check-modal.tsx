'use client'

import { KeyRound, Loader2, Mail, Smartphone } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { sendCredentialEmailCode } from '@/features/taxpayers/actions/sendCredentialEmailCode.action'
import type { CredentialCheck, CredentialCheckMethod, CredentialCheckOptions } from '@/features/taxpayers/types'
import { Modal } from '../modal'
import { Btn } from './btn'

interface Props {
  rfc: string
  /** Lo que se va a mostrar, con artículo: «la CIEC». */
  subject: string
  options: CredentialCheckOptions
  /** Comprueba y lee en el servidor. Devuelve el mensaje de error, o null si ya se mostró el dato. */
  onCheck: (check: CredentialCheck) => Promise<string | null>
  onClose: () => void
}

/** Última opción usada en este navegador. Solo el nombre de la opción: nunca la contraseña ni el código. */
const LAST_METHOD_KEY = 'credential-check-method'
const RESEND_SECONDS = 30

const METHODS: Record<CredentialCheckMethod, { icon: typeof Mail; title: string; label: string; hint: string }> = {
  mfa: {
    icon: Smartphone,
    title: 'Aplicación de códigos',
    label: 'Código de 6 dígitos',
    hint: 'Abre tu aplicación y escribe el código de Contabilizate. Si acabas de usarlo para entrar, espera al siguiente.',
  },
  password: {
    icon: KeyRound,
    title: 'Contraseña',
    label: 'Tu contraseña',
    hint: 'La misma con la que entras a esta plataforma.',
  },
  email: {
    icon: Mail,
    title: 'Código por correo',
    label: 'Código de 6 dígitos',
    hint: 'Te enviamos un código que vence en 10 minutos.',
  },
}
const ORDER: CredentialCheckMethod[] = ['mfa', 'password', 'email']

function lastMethod(available: CredentialCheckMethod[]): CredentialCheckMethod | null {
  try {
    const saved = localStorage.getItem(LAST_METHOD_KEY) as CredentialCheckMethod | null
    if (saved && available.includes(saved)) return saved
  } catch {
    // Sin storage (modo privado): se usa la primera disponible.
  }
  return available[0] ?? null
}

function rememberMethod(method: CredentialCheckMethod) {
  try {
    localStorage.setItem(LAST_METHOD_KEY, method)
  } catch {
    // Sin storage: la próxima vez vuelve a elegir.
  }
}

/**
 * El personal confirma quién es antes de ver una CIEC o una e.firma. Se monta al abrirse y se desmonta al
 * cerrarse: lo escrito no sobrevive. La comprobación ocurre en el servidor; esta ventana no autoriza nada.
 */
export function CredentialCheckModal({ rfc, subject, options, onCheck, onClose }: Props) {
  const available = ORDER.filter((m) => options.methods.includes(m))
  const [method, setMethod] = useState<CredentialCheckMethod | null>(() => lastMethod(available))
  const [value, setValue] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState<'check' | 'email' | null>(null)
  const [sent, setSent] = useState(false)
  const [wait, setWait] = useState(0)
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (wait <= 0) return
    const timer = setTimeout(() => setWait((s) => s - 1), 1000)
    return () => clearTimeout(timer)
  }, [wait])

  const handleClose = () => {
    if (busy !== 'check') onClose()
  }

  // Esc cierra, igual que la X. Mientras comprueba no, para no perder la respuesta.
  useEffect(() => {
    if (busy === 'check') return
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [busy, onClose])

  // El campo se deshabilita mientras comprueba y pierde el cursor: tras un error se devuelve para reintentar.
  useEffect(() => {
    if (error && busy === null) inputRef.current?.focus()
  }, [error, busy])

  const handleMethod = (next: CredentialCheckMethod) => {
    setMethod(next)
    setValue('')
    setError(null)
  }

  const handleSendCode = async () => {
    setBusy('email')
    setError(null)
    const res = await sendCredentialEmailCode(rfc)
    setBusy(null)
    if (!res.success) {
      setError(res.error.message)
      return
    }
    setValue('')
    setSent(true)
    setWait(RESEND_SECONDS)
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!method || !value || busy) return
    setBusy('check')
    setError(null)
    // La contraseña va tal cual: un espacio puede ser parte de ella.
    const message = await onCheck({ method, value: method === 'password' ? value : value.replace(/\s/g, '') })
    if (message === null) {
      rememberMethod(method)
      return
    }
    setBusy(null)
    setValue('')
    setError(message)
  }

  const copy = method ? METHODS[method] : null
  const needsSend = method === 'email' && !sent

  return (
    <Modal
      isOpen
      onClose={handleClose}
      title="Confirma que eres tú"
      subtitle={
        <>
          Para ver {subject} de <strong style={{ color: 'var(--ink-900)' }}>{rfc}</strong>
        </>
      }
      maxWidth={460}
    >
      {!method || !copy ? (
        <p className="text-[13.5px] leading-relaxed" style={{ color: 'var(--ink-700)' }}>
          Tu cuenta no tiene contraseña, aplicación de códigos ni correo confirmado. Pide ayuda al equipo de sistemas.
        </p>
      ) : (
        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <fieldset className="flex flex-col gap-2" disabled={busy !== null}>
            <legend className="mb-2 text-[13px] font-semibold" style={{ color: 'var(--ink-700)' }}>
              ¿Cómo quieres confirmarlo?
            </legend>
            {available.map((m) => {
              const Icon = METHODS[m].icon
              const selected = m === method
              return (
                <label
                  key={m}
                  className="flex cursor-pointer items-center gap-3 rounded-xl px-4 py-3 text-[14px] font-bold transition has-[:focus-visible]:outline has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2"
                  style={{
                    background: selected ? 'var(--brand-100)' : 'var(--card)',
                    border: `1px solid ${selected ? 'var(--brand-700)' : 'var(--border)'}`,
                    color: selected ? 'var(--brand-700)' : 'var(--ink-900)',
                  }}
                >
                  <input
                    type="radio"
                    name="credential-check-method"
                    value={m}
                    checked={selected}
                    onChange={() => handleMethod(m)}
                    className="sr-only"
                  />
                  <Icon size={18} aria-hidden="true" />
                  {METHODS[m].title}
                </label>
              )
            })}
          </fieldset>

          <p className="text-[13px] leading-relaxed" style={{ color: 'var(--ink-500)' }} aria-live="polite">
            {method === 'email' && sent
              ? `Enviamos el código a ${options.emailHint ?? 'tu correo'}. Vence en 10 minutos.`
              : copy.hint}
          </p>

          {!needsSend && (
            <div className="flex flex-col gap-1.5">
              <label htmlFor="credential-check-value" className="text-[13px] font-semibold" style={{ color: 'var(--ink-700)' }}>
                {copy.label}
              </label>
              <input
                key={method}
                ref={inputRef}
                id="credential-check-value"
                type={method === 'password' ? 'password' : 'text'}
                inputMode={method === 'password' ? undefined : 'numeric'}
                autoComplete={method === 'password' ? 'current-password' : 'one-time-code'}
                maxLength={method === 'password' ? 200 : 7}
                autoFocus
                value={value}
                onChange={(e) => setValue(e.target.value)}
                disabled={busy !== null}
                aria-invalid={Boolean(error)}
                aria-describedby={error ? 'credential-check-error' : undefined}
                className="w-full rounded-xl px-4 py-3 text-[14px]"
                style={{ background: 'var(--input)', border: '1px solid var(--border)', color: 'var(--foreground)' }}
              />
            </div>
          )}

          {error && (
            <div
              id="credential-check-error"
              role="alert"
              className="rounded-xl px-4 py-2.5 text-[13px] font-semibold"
              style={{ background: 'var(--coral-soft)', color: 'var(--violet-ink)' }}
            >
              {error}
            </div>
          )}

          {needsSend ? (
            <Btn type="button" kind="brand" block onClick={() => void handleSendCode()} disabled={busy !== null}>
              {busy === 'email' ? (
                <>
                  <Loader2 size={16} className="animate-spin" /> Enviando…
                </>
              ) : (
                `Enviar código a ${options.emailHint ?? 'mi correo'}`
              )}
            </Btn>
          ) : (
            <Btn type="submit" kind="brand" block disabled={!value || busy !== null}>
              {busy === 'check' ? (
                <>
                  <Loader2 size={16} className="animate-spin" /> Comprobando…
                </>
              ) : (
                'Confirmar y ver'
              )}
            </Btn>
          )}

          {method === 'email' && sent && (
            <button
              type="button"
              onClick={() => void handleSendCode()}
              disabled={wait > 0 || busy !== null}
              className="self-center text-[13px] font-bold underline-offset-2 hover:underline disabled:no-underline disabled:opacity-60"
              style={{ color: 'var(--ink-700)' }}
            >
              {wait > 0 ? `Enviar otro código en ${wait} s` : 'Enviar otro código'}
            </button>
          )}
        </form>
      )}
    </Modal>
  )
}
