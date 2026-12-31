import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { readMfaChallenge } from "@/features/auth/lib/mfaChallenge";
import { PUBLIC_ROUTES } from "@/lib/routes";
import { MfaClient } from "./mfa-client";

export const metadata: Metadata = {
  title: "Verificación en dos pasos",
  robots: { index: false, follow: false },
};

export default async function SecondFactorPage() {
  const challenge = await readMfaChallenge();
  if (!challenge) redirect(PUBLIC_ROUTES.LOGIN);
  return <MfaClient setupRequired={challenge.setupRequired} />;
}
