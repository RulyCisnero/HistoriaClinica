const URL_API = (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/$/, "") || "http://localhost:3000";

type RespuestaError = { error?: { mensaje?: string; codigo?: string }; message?: string };

export class ErrorApi extends Error {
  readonly estado: number;
  readonly codigo?: string;
  constructor(mensaje: string, estado: number, codigo?: string) {
    super(mensaje);
    this.name = "ErrorApi";
    this.estado = estado;
    this.codigo = codigo;
  }
}

export async function solicitarApi<T>(
  ruta: string,
  opciones: RequestInit = {},
): Promise<T> {
  const encabezados = new Headers(opciones.headers);
  const esFormulario = opciones.body instanceof FormData;
  if (!esFormulario && opciones.body !== undefined && !encabezados.has("Content-Type")) {
    encabezados.set("Content-Type", "application/json");
  }

  let respuesta: Response;
  try {
    respuesta = await fetch(`${URL_API}/api/v1${ruta}`, {
      ...opciones,
      headers: encabezados,
      credentials: "include",
    });
  } catch {
    throw new ErrorApi("No se pudo conectar con el servidor. Verificá que el backend esté disponible.", 0, "API_NO_DISPONIBLE");
  }

  if (respuesta.status === 204) return undefined as T;
  if (respuesta.status === 401) window.dispatchEvent(new Event("sesion-expirada"));
  const contenido = await respuesta.json().catch(() => null) as RespuestaError | T | null;
  if (!respuesta.ok) {
    const error = contenido as RespuestaError | null;
    throw new ErrorApi(
      error?.error?.mensaje || error?.message || `La operación falló (HTTP ${respuesta.status}).`,
      respuesta.status,
      error?.error?.codigo,
    );
  }
  return contenido as T;
}

export const enviarJson = (metodo: "POST" | "PATCH" | "PUT", datos: unknown): RequestInit => ({
  method: metodo,
  body: JSON.stringify(datos),
});
