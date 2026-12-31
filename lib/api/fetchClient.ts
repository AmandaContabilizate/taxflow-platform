import { cookies } from "next/headers";
import { getBaseUrl, type ApiType } from "./apiUrls";
import { getErrorMessage, hasErrorCode } from "./errorMessages";
import { readAuthToken } from "./tokenCookie";
import { visitorHeaders } from "./visitorHeaders";

// El backend .NET en dev local usa un certificado HTTPS autofirmado.
// Se desactiva la verificación aquí para garantizar que aplique en development.
if (process.env.NODE_ENV === "development") {
  process.env.NODE_TLS_REJECT_UNAUTHORIZED = "0";
}

// =============================================================
// Errores
// =============================================================

export class ApiError extends Error {
  status: number;
  statusText: string;
  body: unknown;
  url: string;
  errorCode?: string;

  constructor(opts: {
    message: string;
    status: number;
    statusText: string;
    body: unknown;
    url: string;
    errorCode?: string;
  }) {
    super(opts.message);
    this.name = "ApiError";
    this.status = opts.status;
    this.statusText = opts.statusText;
    this.body = opts.body;
    this.url = opts.url;
    this.errorCode = opts.errorCode;
  }
}

type RequestOptions = Omit<RequestInit, "method" | "body" | "headers"> & {
  headers?: Record<string, string>;
};

/**
 * ValidationProblemDetails de ASP.NET Core: el mensaje útil vive en `errors`
 * ({campo: [mensajes]}). Ese body NO trae `detail`, y su `title` es siempre
 * "One or more validation errors occurred.", que es lo que se veía en pantalla.
 * Las llaves que empiezan con `$` son errores de deserialización del JSON y su
 * nombre no le dice nada a nadie: se muestra solo el mensaje.
 */
function validationMessage(errors?: Record<string, string[]>): string | undefined {
  if (!errors) return undefined;
  const parts = Object.entries(errors).flatMap(([field, messages]) =>
    (messages ?? []).map((m) => (field && !field.startsWith("$") ? `${field}: ${m}` : m)),
  );
  return parts.length > 0 ? parts.join(" ") : undefined;
}

/**
 * Cuando el backend responde con la Developer Exception Page de ASP.NET, el body
 * es texto plano con el stack trace COMPLETO y el volcado de headers — incluido
 * `Authorization: Bearer <jwt>`. Ese texto terminaba pintado tal cual en pantalla.
 * Solo se deja pasar un body de texto corto y sin pinta de volcado; el resto cae
 * al mensaje genérico por status.
 */
function safeRawMessage(raw: string): string | undefined {
  const text = raw.trim();
  if (!text) return undefined;
  const looksLikeDump =
    text.length > 300 ||
    /\n/.test(text) ||
    /\bat [A-Za-z0-9_.]+\(/.test(text) ||
    /Authorization:|HEADERS|Exception|Stack trace/i.test(text);
  return looksLikeDump ? undefined : text;
}

/**
 * Último recurso cuando el backend no dijo nada útil. Antes aquí iba
 * `response.statusText`, la frase del protocolo HTTP: en inglés y sin pistas de qué hacer. Un
 * 404 sin cuerpo es ambiguo a propósito —puede ser un id que no existe o una ruta que no está
 * desplegada— y el mensaje lo dice en vez de fingir precisión.
 */
function mensajePorEstado(status: number): string {
  if (status === 401) return "Tu sesión expiró. Vuelve a iniciar sesión.";
  if (status === 403) return "Tu cuenta no tiene permiso para esta consulta.";
  if (status === 404)
    return "No encontramos esta información. Puede que el dato no exista o que el servicio no esté disponible; si se repite, avísale al equipo técnico.";
  if (status === 408 || status === 504) return "El servicio tardó demasiado en responder. Intenta de nuevo.";
  if (status === 409) return "La información cambió mientras trabajabas. Recarga la pantalla.";
  if (status === 429) return "Demasiadas consultas seguidas. Espera un momento e intenta de nuevo.";
  if (status >= 500) return "El servicio no está respondiendo. Intenta de nuevo en unos minutos.";
  return "No pudimos completar la consulta.";
}

// =============================================================
// Headers helpers
// =============================================================

async function buildAuthHeaders(): Promise<Record<string, string>> {
  const cookieStore = await cookies();
  // El token viaja troceado en cookies (auth_token + auth_token_1..n)
  const authToken = readAuthToken((name) => cookieStore.get(name)?.value);
  return authToken ? { Authorization: `Bearer ${authToken}` } : {};
}

function isFormData(body: unknown): body is FormData {
  return (
    !!body &&
    typeof (body as Record<string, unknown>).append === "function" &&
    typeof (body as Record<string, unknown>).getAll === "function"
  );
}

// =============================================================
// Core request
// =============================================================

async function request<T>(
  method: "GET" | "POST" | "PUT" | "PATCH" | "DELETE",
  endpoint: string,
  opts: {
    body?: unknown;
    apiType?: ApiType;
    auth?: boolean;
    options?: RequestOptions;
  } = {},
): Promise<T> {
  const { body, apiType = "default", auth = true, options } = opts;

  const url = `${getBaseUrl(apiType)}${endpoint}`;
  const usingFormData = isFormData(body);

  const headers: Record<string, string> = {
    ...(auth ? await buildAuthHeaders() : {}),
    ...(usingFormData ? {} : { "Content-Type": "application/json" }),
    ...(options?.headers ?? {}),
    ...(await visitorHeaders(apiType)),
  };

  let payload: BodyInit | undefined;
  if (body !== undefined && body !== null) {
    payload = usingFormData ? (body as BodyInit) : JSON.stringify(body);
  }

  // `options` va primero: su `headers` ya está mezclado arriba, y esparcido al final reemplazaba la mezcla completa
  // (se perdían Content-Type y Authorization; Identity respondía 415 al alta de aliado).
  const response = await fetch(url, {
    ...options,
    method,
    headers,
    body: payload,
  });

  // Read body once as text — más seguro con respuestas vacías o no-JSON.
  const rawText = await response.text();
  const contentType = response.headers.get("content-type") ?? "";
  // Incluye "application/problem+json" (ProblemDetails de ASP.NET Core), no
  // solo "application/json" — si no, el body de un error 400/404 nunca se
  // parsea y detail/title/errorCode quedan inaccesibles para el caller.
  let data: unknown = rawText;
  if (contentType.includes("json") && rawText) {
    try {
      data = JSON.parse(rawText);
    } catch {
      data = rawText;
    }
  }

  if (!response.ok) {
    const parsed =
      typeof data === "object" && data !== null
        ? (data as {
          message?: string;
          error?: string;
          detail?: string;
          title?: string;
          errors?: Record<string, string[]>;
          errorCode?: string;
          extensions?: { errorCode?: string };
        })
        : undefined;

    const errorCode = parsed?.errorCode ?? parsed?.extensions?.errorCode;

    // Distintos formatos de error del backend: `error` (respuestas custom),
    // ProblemDetails `detail` (específico) y `title` (genérico, p. ej. "Not
    // Found"). El catálogo (errorCode → mensaje amigable) tiene prioridad
    // sobre el texto crudo del backend (a veces en inglés, p. ej. mensajes
    // de validación de ASP.NET Identity) — pero solo si el código está
    // catalogado, para no ocultar un `detail` específico con "Error
    // desconocido".
    // `title` solo cuando dice algo: en un 404 de ruta que no existe, o en cualquier error que
    // ASP.NET arma solo, ProblemDetails trae `title` = la frase del protocolo ("Not Found"), que
    // es lo mismo que `statusText`. Pintarla dejaba al usuario con un "Not Found" en inglés en
    // medio de la pantalla, sin forma de distinguir un dato que no existe de un servicio caído.
    const tituloEspecifico =
      parsed?.title && parsed.title !== response.statusText ? parsed.title : undefined;

    const message =
      (hasErrorCode(errorCode) ? getErrorMessage(errorCode) : null) ??
      (typeof data === "string" ? safeRawMessage(data) : undefined) ??
      parsed?.message ??
      parsed?.error ??
      validationMessage(parsed?.errors) ??
      parsed?.detail ??
      tituloEspecifico ??
      mensajePorEstado(response.status);

    throw new ApiError({
      message: message || `HTTP ${response.status}`,
      status: response.status,
      statusText: response.statusText,
      body: data,
      url,
      errorCode,
    });
  }

  return data as T;
}

// =============================================================
// Public API
// =============================================================

export const fetchGet = <T>(
  endpoint: string,
  apiType: ApiType = "default",
  options?: RequestOptions,
) => request<T>("GET", endpoint, { apiType, options });

export const fetchPost = <T>(
  endpoint: string,
  body?: unknown,
  apiType: ApiType = "default",
  options?: RequestOptions,
) => request<T>("POST", endpoint, { body, apiType, options });

export const fetchPut = <T>(
  endpoint: string,
  body?: unknown,
  apiType: ApiType = "default",
  options?: RequestOptions,
) => request<T>("PUT", endpoint, { body, apiType, options });

export const fetchPatch = <T>(
  endpoint: string,
  body?: unknown,
  apiType: ApiType = "default",
  options?: RequestOptions,
) => request<T>("PATCH", endpoint, { body, apiType, options });

export const fetchDelete = <T>(
  endpoint: string,
  apiType: ApiType = "default",
  options?: RequestOptions,
) => request<T>("DELETE", endpoint, { apiType, options });

export const fetchGetPublic = <T>(
  endpoint: string,
  apiType: ApiType = "default",
  options?: RequestOptions,
) => request<T>("GET", endpoint, { apiType, auth: false, options });

export const fetchPostPublic = <T>(
  endpoint: string,
  body?: unknown,
  apiType: ApiType = "default",
  options?: RequestOptions,
) => request<T>("POST", endpoint, { body, apiType, auth: false, options });

export async function fetchPostMultipart<T>(
  endpoint: string,
  formData: FormData,
  apiType: ApiType = "default",
  options?: RequestOptions,
): Promise<T> {
  return request<T>("POST", endpoint, { body: formData, apiType, options });
}

export async function fetchGetBlob(
  endpoint: string,
  apiType: ApiType = "default",
): Promise<{ blob: Blob; filename?: string }> {
  const url = `${getBaseUrl(apiType)}${endpoint}`;
  const headers = await buildAuthHeaders();

  const response = await fetch(url, {
    method: "GET",
    headers,
    cache: "no-store",
  });
  if (!response.ok) {
    const errorText = await response.text();
    // Los binarios también pueden fallar con ProblemDetails (400/403 antes de
    // generar el archivo): se intenta extraer errorCode igual que en `request`.
    let errorCode: string | undefined;
    let message = safeRawMessage(errorText) ?? mensajePorEstado(response.status);
    try {
      const parsed = JSON.parse(errorText) as {
        detail?: string;
        title?: string;
        errors?: Record<string, string[]>;
        errorCode?: string;
        extensions?: { errorCode?: string };
      };
      errorCode = parsed.errorCode ?? parsed.extensions?.errorCode;
      message =
        (hasErrorCode(errorCode) ? getErrorMessage(errorCode) : undefined) ??
        validationMessage(parsed.errors) ??
        parsed.detail ??
        // Igual que en `request`: el `title` genérico de ProblemDetails es la frase del
        // protocolo y no se pinta.
        (parsed.title && parsed.title !== response.statusText ? parsed.title : undefined) ??
        mensajePorEstado(response.status);
    } catch {
      // No era JSON: se deja el texto crudo si es corto y no es un volcado.
    }
    throw new ApiError({
      message: message || `HTTP ${response.status}`,
      status: response.status,
      statusText: response.statusText,
      body: errorText,
      url,
      errorCode,
    });
  }

  const cd = response.headers.get("content-disposition");
  let filename: string | undefined;
  if (cd) {
    const star = /filename\*=UTF-8''([^;\n]+)/i.exec(cd);
    if (star?.[1]) {
      try {
        filename = decodeURIComponent(star[1].replace(/['"]/g, ""));
      } catch {
        filename = star[1];
      }
    } else {
      const m = /filename="?([^";]+)"?/i.exec(cd);
      if (m?.[1]) filename = m[1];
    }
  }

  return { blob: await response.blob(), filename };
}
