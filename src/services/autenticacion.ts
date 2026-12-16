import { enviarJson, solicitarApi } from "./api";

export type UsuarioAutenticado = {
  id: string;
  medicoId: string;
  email: string;
  nombre: string;
  apellido: string;
  especialidad: "UROLOGIA" | "REUMATOLOGIA";
};

type RespuestaUsuario = { usuario: UsuarioAutenticado };

export function iniciarSesion(email: string, clave: string) {
  return solicitarApi<RespuestaUsuario>(
    "/autenticacion/iniciar-sesion",
    enviarJson("POST", { email, clave }),
  );
}

export function obtenerSesion() {
  return solicitarApi<RespuestaUsuario>("/autenticacion/yo");
}

export function cerrarSesion() {
  return solicitarApi<{ mensaje: string }>(
    "/autenticacion/cerrar-sesion",
    enviarJson("POST", {}),
  );
}
