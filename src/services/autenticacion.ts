const URL_API = (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/$/, "") || "http://localhost:3000";

export type UsuarioAutenticado = {
  id: string;
  medicoId: string;
  email: string;
  nombre: string;
  apellido: string;
  especialidad: "UROLOGIA" | "REUMATOLOGIA";
};

type RespuestaUsuario = { usuario: UsuarioAutenticado };

async function solicitar<T>(ruta: string, opciones: RequestInit = {}): Promise<T> {
  let respuesta: Response;
  try {
    respuesta = await fetch(`${URL_API}/api/v1/autenticacion${ruta}`, {
      ...opciones,
      credentials: "include",
      headers: {
        "Content-Type": "application/json",
        ...opciones.headers,
      },
    });
  } catch {
    throw new Error("No se pudo conectar con el servidor. Verificá que el backend esté iniciado.");
  }

  const cuerpo = await respuesta.json().catch(() => ({})) as {
    usuario?: UsuarioAutenticado;
    error?: { mensaje?: string };
  };
  if (!respuesta.ok) {
    throw new Error(cuerpo.error?.mensaje || "No se pudo completar la operación.");
  }
  return cuerpo as T;
}

export async function iniciarSesion(email: string, clave: string) {
  return solicitar<RespuestaUsuario>("/iniciar-sesion", {
    method: "POST",
    body: JSON.stringify({ email, clave }),
  });
}

export async function obtenerSesion() {
  return solicitar<RespuestaUsuario>("/yo");
}

export async function cerrarSesion() {
  return solicitar<{ mensaje: string }>("/cerrar-sesion", { method: "POST" });
}
