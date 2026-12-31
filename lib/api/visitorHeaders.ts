import { headers } from "next/headers";

/**
 * IP de la persona que está usando el sitio, para que Identity pueda limitar intentos por IP: sin esto
 * vería la de este servidor para todos. Va con una llave (App Setting FRONT_CLIENT_IP_KEY, la misma que
 * Security:RateLimit:FrontKey en Identity) porque un encabezado solo lo puede inventar cualquiera.
 * Solo se manda a Identity. Sin la llave configurada no agrega nada.
 */
export async function visitorHeaders(apiType: string): Promise<Record<string, string>> {
  const key = process.env.FRONT_CLIENT_IP_KEY?.trim();
  if (!key || (apiType !== "auth" && apiType !== "users")) return {};
  try {
    // App Service agrega la IP real al final; lo anterior lo escribe quien hace la petición.
    const ip = (await headers()).get("x-forwarded-for")?.split(",").pop()?.trim();
    return ip ? { "X-Front-Key": key, "X-Visitor-IP": ip } : {};
  } catch {
    return {}; // fuera de una petición (build, tareas)
  }
}
