import { createHash, randomBytes } from "node:crypto";

export const NOMBRE_COOKIE_SESION = "sesion_medica";
export const DURACION_SESION_DIAS = 7;

export function crearTokenSesion(): string {
  return randomBytes(32).toString("base64url");
}

export function obtenerHashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export function leerCookie(
  encabezadoCookie: string | undefined,
  nombre: string,
): string | undefined {
  if (!encabezadoCookie) return undefined;

  const prefijo = `${nombre}=`;
  const cookie = encabezadoCookie
    .split(";")
    .map((parte) => parte.trim())
    .find((parte) => parte.startsWith(prefijo));

  return cookie?.slice(prefijo.length);
}
