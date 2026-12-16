const URL_API = import.meta.env.DEV\n  ? ""\n  : (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/$/, "") || "";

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

function emitirSesionExpirada(respuesta: Response) {
  if (respuesta.status === 401) {
    window.dispatchEvent(new Event("sesion-expirada"));
  }
}

async function crearErrorApi(respuesta: Response): Promise<ErrorApi> {
  const contenido = await respuesta.json().catch(() => null) as RespuestaError | null;
  return new ErrorApi(
    contenido?.error?.mensaje || contenido?.message || `La operación falló (HTTP ${respuesta.status}).`,
    respuesta.status,
    contenido?.error?.codigo,
  );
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
    throw new ErrorApi(
      "No se pudo conectar con el servidor. Verificá que el backend esté disponible.",
      0,
      "API_NO_DISPONIBLE",
    );
  }

  emitirSesionExpirada(respuesta);
  if (respuesta.status === 204) return undefined as T;

  if (!respuesta.ok) throw await crearErrorApi(respuesta);
  return await respuesta.json() as T;
}

/** Realiza una petición autenticada que devuelve un archivo en lugar de JSON. */
export async function solicitarArchivoApi(ruta: string): Promise<Response> {
  let respuesta: Response;
  try {
    respuesta = await fetch(`${URL_API}/api/v1${ruta}`, {
      credentials: "include",
    });
  } catch {
    throw new ErrorApi(
      "No se pudo conectar con el servidor. Verificá que el backend esté disponible.",
      0,
      "API_NO_DISPONIBLE",
    );
  }

  emitirSesionExpirada(respuesta);
  if (!respuesta.ok) throw await crearErrorApi(respuesta);
  return respuesta;
}

export const enviarJson = (
  metodo: "POST" | "PATCH" | "PUT",
  datos: unknown,
): RequestInit => ({
  method: metodo,
  body: JSON.stringify(datos),
});
