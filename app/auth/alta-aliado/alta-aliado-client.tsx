"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Building2, Eye, EyeOff, Loader2, MailCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  confirmPartnershipSignup,
  resendPartnershipSignupCode,
  startPartnershipSignup,
  validatePartnershipSignupCode,
} from "@/features/auth/actions";
import { getPasswordErrors } from "@/features/auth/lib/passwordPolicy";
import { PUBLIC_ROUTES } from "@/lib/routes";

type Step = "code" | "details" | "verify";

const RESEND_SECONDS = 60;

/** Códigos que significan "este código ya no sirve": se regresa al paso 1. */
const DEAD_CODE_ERRORS = new Set([
  "SIGNUP_CODE_INVALID",
  "SIGNUP_CODE_EXPIRED",
  "SIGNUP_CODE_ALREADY_USED",
  "SIGNUP_CODE_REVOKED",
]);

export const AltaAliadoClient = ({ initialCode }: { initialCode: string }) => {
  const router = useRouter();
  const [step, setStep] = useState<Step>("code");
  const [code, setCode] = useState(initialCode);
  const [partnershipName, setPartnershipName] = useState("");
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [maskedEmail, setMaskedEmail] = useState("");
  const [verificationCode, setVerificationCode] = useState("");
  const [resendIn, setResendIn] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [info, setInfo] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const autoValidated = useRef(false);

  useEffect(() => {
    if (resendIn <= 0) return;
    const t = setTimeout(() => setResendIn((s) => s - 1), 1000);
    return () => clearTimeout(t);
  }, [resendIn]);

  const handleDeadCode = (errorCode: string | undefined, message: string) => {
    setError(message);
    if (errorCode && DEAD_CODE_ERRORS.has(errorCode)) {
      setStep("code");
      setPartnershipName("");
    }
  };

  const validate = useCallback(async (value: string) => {
    setError(null);
    setInfo(null);
    setLoading(true);
    const res = await validatePartnershipSignupCode(value);
    setLoading(false);
    if (!res.success) {
      setError(res.error.message);
      return;
    }
    setPartnershipName(res.value.partnershipName);
    setStep("details");
  }, []);

  // La liga del ejecutivo trae ?codigo=: se valida solo al abrir.
  useEffect(() => {
    if (autoValidated.current || !initialCode.trim()) return;
    autoValidated.current = true;
    void validate(initialCode);
  }, [initialCode, validate]);

  const handleCodeSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!code.trim() || loading) return;
    void validate(code);
  };

  const handleDetailsSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;
    setError(null);
    setInfo(null);
    if (fullName.trim().length < 3) {
      setError("Escribe tu nombre completo.");
      return;
    }
    if (password !== confirmPassword) {
      setError("Las contraseñas no coinciden.");
      return;
    }
    const passwordErrors = getPasswordErrors(password);
    if (passwordErrors.length > 0) {
      setError(passwordErrors[0]);
      return;
    }

    setLoading(true);
    const res = await startPartnershipSignup({ code, fullName, email, phone, password });
    setLoading(false);
    if (!res.success) {
      handleDeadCode(res.error.errorCode, res.error.message);
      return;
    }
    setMaskedEmail(res.value);
    setVerificationCode("");
    setResendIn(RESEND_SECONDS);
    setStep("verify");
  };

  const handleResend = async () => {
    if (resendIn > 0 || loading) return;
    setError(null);
    setInfo(null);
    setLoading(true);
    const res = await resendPartnershipSignupCode({ code, email });
    setLoading(false);
    if (!res.success) {
      handleDeadCode(res.error.errorCode, res.error.message);
      return;
    }
    setResendIn(RESEND_SECONDS);
    setInfo(`Te enviamos un código nuevo a ${res.value}.`);
  };

  const handleVerifySubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading || verificationCode.trim().length !== 6) return;
    setError(null);
    setInfo(null);
    setLoading(true);
    const res = await confirmPartnershipSignup({ code, fullName, email, phone, password, verificationCode });
    if (!res.success) {
      setLoading(false);
      handleDeadCode(res.error.errorCode, res.error.message);
      return;
    }
    router.push(res.value);
  };

  return (
    <main
      className="force-light flex min-h-screen items-center justify-center p-4"
      style={{ background: "var(--background)" }}
    >
      <div
        className="w-full max-w-md rounded-3xl p-8"
        style={{ background: "var(--card)", border: "1px solid var(--border)" }}
      >
        <h1 className="text-xl font-black" style={{ color: "var(--card-foreground)" }}>
          Crea tu usuario administrador
        </h1>
        <p className="mt-1 text-sm" style={{ color: "var(--muted-foreground)" }}>
          {step === "code" && "Escribe el código de alta que te envió tu ejecutivo de Contabilízate."}
          {step === "details" && "Captura tus datos. Con este usuario entrarás al portal de tu empresa."}
          {step === "verify" && "Confirma tu correo para terminar."}
        </p>

        {partnershipName && step !== "code" && (
          <div
            className="mt-5 flex items-center gap-3 rounded-xl px-4 py-3 text-sm"
            style={{ background: "var(--muted)", color: "var(--foreground)" }}
          >
            <Building2 size={18} className="shrink-0" />
            <span>
              Vas a crear el administrador de <b>{partnershipName}</b>.
            </span>
          </div>
        )}

        {error && (
          <div
            role="alert"
            className="mt-5 rounded-xl px-4 py-3 text-sm font-semibold"
            style={{ background: "var(--destructive)", color: "var(--destructive-foreground)" }}
          >
            {error}
          </div>
        )}
        {info && (
          <div className="mt-5 rounded-xl px-4 py-3 text-sm" style={{ background: "var(--muted)", color: "var(--foreground)" }}>
            {info}
          </div>
        )}

        {step === "code" && (
          <form onSubmit={handleCodeSubmit} className="mt-6 space-y-4">
            <div className="space-y-2">
              <Label htmlFor="signupCode">Código de alta</Label>
              <Input
                id="signupCode"
                autoComplete="off"
                autoCapitalize="characters"
                spellCheck={false}
                required
                placeholder="ALTA-XXXX-XXXX-XXXX"
                className="font-mono uppercase tracking-wider"
                value={code}
                onChange={(e) => setCode(e.target.value)}
              />
            </div>
            <Button type="submit" disabled={loading || !code.trim()} className="w-full">
              {loading ? <Loader2 size={16} className="animate-spin" /> : "Continuar"}
            </Button>
          </form>
        )}

        {step === "details" && (
          <form onSubmit={handleDetailsSubmit} className="mt-6 space-y-4">
            <div className="space-y-2">
              <Label htmlFor="fullName">Nombre completo</Label>
              <Input id="fullName" autoComplete="name" required value={fullName} onChange={(e) => setFullName(e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="email">Correo</Label>
              <Input id="email" type="email" autoComplete="email" required value={email} onChange={(e) => setEmail(e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="phone">
                Teléfono{" "}
                <span className="font-normal" style={{ color: "var(--muted-foreground)" }}>
                  (opcional)
                </span>
              </Label>
              <Input id="phone" type="tel" autoComplete="tel" value={phone} onChange={(e) => setPhone(e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label htmlFor="password">
                Contraseña{" "}
                <span className="font-normal" style={{ color: "var(--muted-foreground)" }}>
                  (mín. 8 caracteres, mayúscula, minúscula, número y símbolo)
                </span>
              </Label>
              <div className="relative">
                <Input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="new-password"
                  minLength={8}
                  required
                  placeholder="••••••••"
                  className="pr-10"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((s) => !s)}
                  className="absolute inset-y-0 right-3 inline-flex items-center"
                  style={{ color: "#857AC0" }}
                  aria-label={showPassword ? "Ocultar contraseña" : "Mostrar contraseña"}
                >
                  {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                </button>
              </div>
            </div>
            <div className="space-y-2">
              <Label htmlFor="confirmPassword">Confirmar contraseña</Label>
              <Input
                id="confirmPassword"
                type={showPassword ? "text" : "password"}
                autoComplete="new-password"
                minLength={8}
                required
                placeholder="••••••••"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
              />
            </div>
            <Button type="submit" disabled={loading} className="w-full">
              {loading ? <Loader2 size={16} className="animate-spin" /> : "Enviarme el código de verificación"}
            </Button>
          </form>
        )}

        {step === "verify" && (
          <form onSubmit={handleVerifySubmit} className="mt-6 space-y-4">
            <div className="flex items-start gap-3 text-sm" style={{ color: "var(--foreground)" }}>
              <MailCheck size={20} className="mt-0.5 shrink-0" />
              <span>
                Te enviamos un código de 6 dígitos a <b>{maskedEmail}</b>. Vence en 2 horas; si no lo ves, revisa tu carpeta de spam.
              </span>
            </div>
            <div className="space-y-2">
              <Label htmlFor="verificationCode">Código de verificación</Label>
              <Input
                id="verificationCode"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                required
                placeholder="000000"
                className="font-mono text-lg tracking-[0.4em]"
                value={verificationCode}
                onChange={(e) => setVerificationCode(e.target.value.replace(/\D/g, "").slice(0, 6))}
              />
            </div>
            <Button type="submit" disabled={loading || verificationCode.length !== 6} className="w-full">
              {loading ? <Loader2 size={16} className="animate-spin" /> : "Crear mi usuario"}
            </Button>
            <div className="flex items-center justify-between text-xs font-semibold">
              <button
                type="button"
                onClick={() => {
                  setError(null);
                  setInfo(null);
                  setStep("details");
                }}
                disabled={loading}
                className="hover:underline disabled:opacity-50"
                style={{ color: "var(--muted-foreground)" }}
              >
                Cambiar mis datos
              </button>
              <button
                type="button"
                onClick={() => void handleResend()}
                disabled={loading || resendIn > 0}
                className="hover:underline disabled:opacity-50"
                style={{ color: "var(--primary)" }}
              >
                {resendIn > 0 ? `Reenviar código (${resendIn} s)` : "Reenviar código"}
              </button>
            </div>
          </form>
        )}

        <Link
          href={PUBLIC_ROUTES.LOGIN}
          className="mt-6 block text-center text-xs font-semibold hover:underline"
          style={{ color: "var(--muted-foreground)" }}
        >
          ¿Ya tienes usuario? Inicia sesión
        </Link>
      </div>
    </main>
  );
};
