import "server-only";
import { headers } from "next/headers";

/**
 * Cabecera X-Client-Ip con la IP del navegador, para los endpoints anónimos de Identity que limitan por cliente
 * (alta de aliado). Las server actions llaman a Identity desde este servidor: sin la cabecera, Identity vería
 * siempre la IP de taxflow y todos los aliados compartirían un solo cupo y un solo bloqueo.
 * Azure App Service manda `x-forwarded-for` como "ip:puerto"; Identity quita el puerto y valida.
 */
export async function clientIpHeader(): Promise<Record<string, string>> {
  const h = await headers();
  const raw = h.get("x-forwarded-for")?.split(",")[0] ?? h.get("x-real-ip") ?? h.get("x-client-ip") ?? "";
  const ip = raw.trim();
  if (!ip || ip.length > 64 || !/^[0-9A-Fa-f:.[\]]+$/.test(ip)) return {};
  return { "X-Client-Ip": ip };
}
