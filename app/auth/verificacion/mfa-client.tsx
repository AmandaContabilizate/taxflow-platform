"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { QRCodeSVG } from "qrcode.react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { setupMfa, verifyMfa } from "@/features/auth/actions";
import type { MfaSetup } from "@/features/auth/types";
import { PUBLIC_ROUTES } from "@/lib/routes";

const MUTED = { color: "var(--muted-foreground)" } as const;
/** La llave en grupos de cuatro, para copiarla a mano sin perderse. */
const grouped = (secret: string) => secret.match(/.{1,4}/g)?.join(" ") ?? secret;

export function MfaClient({ setupRequired }: { setupRequired: boolean }) {
  const [setup, setSetup] = useState<MfaSetup | null>(null);
  const [code, setCode] = useState("");
  const [useRecovery, setUseRecovery] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [expired, setExpired] = useState(false);
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState<{ destination: string; recoveryCodes: string[] } | null>(null);
  const [saved, setSaved] = useState(false);
  const requested = useRef(false);

  useEffect(() => {
    // Una sola vez: cada llamada genera otra llave y la que ya se escaneó dejaría de servir.
    if (!setupRequired || requested.current) return;
    requested.current = true;
    void setupMfa().then((res) => {
      if (res.success) {
        setSetup(res.value);
        return;
      }
      setError(res.error.message);
      setExpired(res.error.errorCode === "MFA_TICKET_INVALID");
    });
  }, [setupRequired]);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    const res = await verifyMfa(code.trim());
    if (!res.success) {
      setLoading(false);
      setCode("");
      setError(res.error.message);
      setExpired(res.error.errorCode === "MFA_TICKET_INVALID");
      return;
    }
    const { destination, recoveryCodes } = res.value;
    if (recoveryCodes?.length) {
      setLoading(false);
      setDone({ destination, recoveryCodes });
      return;
    }
    // Recarga completa: el menú y los permisos dependen del rol de la sesión nueva.
    window.location.assign(destination);
  }

  function handleDownload() {
    if (!done) return;
    const text = `Códigos de respaldo de Contabilízate\nCada uno sirve una sola vez. No los compartas.\n\n${done.recoveryCodes.join("\n")}\n`;
    const url = URL.createObjectURL(new Blob([text], { type: "text/plain" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "contabilizate-codigos-de-respaldo.txt";
    link.click();
    URL.revokeObjectURL(url);
    setSaved(true);
  }

  return (
    <main
      className="force-light flex min-h-screen items-center justify-center p-4"
      style={{ background: "var(--background)" }}
    >
      <div
        className="w-full max-w-md rounded-3xl p-6 sm:p-8"
        style={{ background: "var(--card)", border: "1px solid var(--border)" }}
      >
        {done ? (
          <>
            <h1 className="text-xl font-black" style={{ color: "var(--card-foreground)" }}>
              Guarda tus códigos de respaldo
            </h1>
            <p className="mt-2 text-sm font-semibold" style={MUTED}>
              Sirven para entrar si pierdes tu celular. Cada uno funciona una sola vez y no los
              volveremos a mostrar.
            </p>
            <ul
              className="mt-4 grid gap-2 rounded-2xl p-4 font-mono text-sm sm:grid-cols-2"
              style={{ background: "var(--muted)", color: "var(--card-foreground)" }}
            >
              {done.recoveryCodes.map((c) => (
                <li key={c}>{c}</li>
              ))}
            </ul>
            <Button type="button" variant="outline" className="mt-4 w-full" onClick={handleDownload}>
              Descargar
            </Button>
            <label
              className="mt-4 flex cursor-pointer items-start gap-2 text-sm font-semibold"
              style={{ color: "var(--card-foreground)" }}
            >
              <input
                type="checkbox"
                className="mt-0.5 h-4 w-4"
                checked={saved}
                onChange={(e) => setSaved(e.target.checked)}
              />
              Ya los guardé en un lugar seguro
            </label>
            <Button
              type="button"
              className="mt-4 w-full"
              disabled={!saved}
              onClick={() => window.location.assign(done.destination)}
            >
              Entrar
            </Button>
          </>
        ) : (
          <>
            <h1 className="text-xl font-black" style={{ color: "var(--card-foreground)" }}>
              {setupRequired ? "Activa la verificación en dos pasos" : "Escribe tu código"}
            </h1>

            {setupRequired ? (
              <ol className="mt-4 list-decimal space-y-3 pl-5 text-sm font-semibold" style={MUTED}>
                <li>Instala Google Authenticator o Microsoft Authenticator en tu celular.</li>
                <li>
                  En la aplicación, agrega una cuenta y escanea este código.
                  {setup ? (
                    <>
                      <span
                        className="mx-auto mt-3 block w-fit rounded-2xl p-3"
                        style={{ background: "#FFFFFF", border: "1px solid var(--border)" }}
                      >
                        <QRCodeSVG value={setup.otpAuthUri} size={184} title="Código para ligar tu aplicación" />
                      </span>
                      <details className="mt-2">
                        <summary className="cursor-pointer">No puedo escanearlo</summary>
                        <span className="mt-1 block">Escribe esta clave en la aplicación:</span>
                        <span
                          className="mt-1 block select-all break-words font-mono"
                          style={{ color: "var(--card-foreground)" }}
                        >
                          {grouped(setup.secret)}
                        </span>
                      </details>
                    </>
                  ) : (
                    !error && <span className="mt-3 block">Preparando el código...</span>
                  )}
                </li>
                <li>Escribe los 6 dígitos que te muestra.</li>
              </ol>
            ) : (
              <p className="mt-2 text-sm font-semibold" style={MUTED}>
                {useRecovery
                  ? "Escribe uno de los códigos de respaldo que guardaste."
                  : "Abre tu aplicación de códigos y escribe los 6 dígitos de Contabilizate."}
              </p>
            )}

            <form onSubmit={handleSubmit} className="mt-5 space-y-4">
              <div className="space-y-2">
                <Label htmlFor="code">{useRecovery ? "Código de respaldo" : "Código de 6 dígitos"}</Label>
                <Input
                  id="code"
                  name="code"
                  autoFocus={!setupRequired}
                  autoComplete="one-time-code"
                  inputMode={useRecovery ? "text" : "numeric"}
                  maxLength={useRecovery ? 24 : 7}
                  required
                  value={code}
                  onChange={(e) => setCode(e.target.value)}
                  className="font-mono text-lg tracking-widest"
                  aria-invalid={Boolean(error)}
                  aria-describedby={error ? "code-error" : undefined}
                />
              </div>
              {error && (
                <p id="code-error" role="alert" className="text-sm font-semibold" style={{ color: "#C23B3B" }}>
                  {error}
                </p>
              )}
              {!expired && (
                <Button
                  type="submit"
                  className="w-full"
                  disabled={loading || !code.trim() || (setupRequired && !setup)}
                >
                  {loading ? "Verificando..." : "Verificar y entrar"}
                </Button>
              )}
            </form>

            <div className="mt-4 flex flex-col items-center gap-3 text-xs font-semibold" style={MUTED}>
              {!setupRequired && !expired && (
                <button
                  type="button"
                  className="hover:underline"
                  onClick={() => {
                    setUseRecovery((v) => !v);
                    setCode("");
                    setError(null);
                  }}
                >
                  {useRecovery ? "Usar mi aplicación de códigos" : "No tengo mi celular"}
                </button>
              )}
              <Link href={PUBLIC_ROUTES.LOGIN} className="hover:underline">
                ← Volver a iniciar sesión
              </Link>
            </div>
          </>
        )}
      </div>
    </main>
  );
}
