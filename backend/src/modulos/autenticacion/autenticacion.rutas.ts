import { Router } from "express";
import { z } from "zod";
import { entorno } from "../../configuracion/entorno.js";
import { baseDeDatos } from "../../configuracion/baseDeDatos.js";
import { ErrorAplicacion } from "../../compartido/errores/errorAplicacion.js";
import { verificarClave } from "../../compartido/seguridad/clave.js";
import {
  crearTokenSesion,
  DURACION_SESION_DIAS,
  NOMBRE_COOKIE_SESION,
  obtenerHashToken,
} from "../../compartido/seguridad/sesion.js";
import { requerirAutenticacion } from "../../middlewares/requerirAutenticacion.js";
import { verificarOrigen } from "../../middlewares/verificarOrigen.js";

export const autenticacionRutas = Router();

const esquemaInicioSesion = z.object({
  email: z.string().trim().email().transform((valor) => valor.toLowerCase()),
  clave: z.string().min(1).max(200),
});

function opcionesCookie() {
  return {
    httpOnly: true,
    secure: entorno.NODE_ENV === "production",
    sameSite: entorno.NODE_ENV === "production" ? ("none" as const) : ("lax" as const),
    path: "/api/v1",
    maxAge: DURACION_SESION_DIAS * 24 * 60 * 60 * 1000,
  };
}

function datosUsuario(autenticacion: {
  usuarioId: string;
  medicoId: string;
  email: string;
  nombre: string;
  apellido: string;
  especialidad: string;
}) {
  return {
    id: autenticacion.usuarioId,
    medicoId: autenticacion.medicoId,
    email: autenticacion.email,
    nombre: autenticacion.nombre,
    apellido: autenticacion.apellido,
    especialidad: autenticacion.especialidad,
  };
}

autenticacionRutas.post("/iniciar-sesion", verificarOrigen, async (solicitud, respuesta) => {
  const resultado = esquemaInicioSesion.safeParse(solicitud.body);

  if (!resultado.success) {
    throw new ErrorAplicacion(
      "Revisá el correo electrónico y la contraseña ingresados.",
      400,
      "DATOS_INICIO_SESION_INVALIDOS",
    );
  }

  const usuario = await baseDeDatos.usuario.findUnique({
    where: { email: resultado.data.email },
    include: { medico: true },
  });

  if (
    !usuario ||
    !usuario.activo ||
    !usuario.medico.activo ||
    !(await verificarClave(resultado.data.clave, usuario.claveHash))
  ) {
    throw new ErrorAplicacion(
      "El correo electrónico o la contraseña son incorrectos.",
      401,
      "CREDENCIALES_INVALIDAS",
    );
  }

  const token = crearTokenSesion();
  const expiraEn = new Date(
    Date.now() + DURACION_SESION_DIAS * 24 * 60 * 60 * 1000,
  );

  const sesion = await baseDeDatos.sesion.create({
    data: {
      usuarioId: usuario.id,
      tokenHash: obtenerHashToken(token),
      expiraEn,
      ultimoUsoEn: new Date(),
    },
  });

  await baseDeDatos.usuario.update({
    where: { id: usuario.id },
    data: { ultimoAcceso: new Date() },
  });

  respuesta.cookie(NOMBRE_COOKIE_SESION, token, opcionesCookie());
  respuesta.status(200).json({
    mensaje: "Sesión iniciada correctamente.",
    usuario: datosUsuario({
      usuarioId: usuario.id,
      medicoId: usuario.medicoId,
      email: usuario.email,
      nombre: usuario.medico.nombre,
      apellido: usuario.medico.apellido,
      especialidad: usuario.medico.especialidad,
    }),
    sesion: {
      expiraEn: sesion.expiraEn.toISOString(),
    },
  });
});

autenticacionRutas.get("/yo", requerirAutenticacion, (solicitud, respuesta) => {
  if (!solicitud.autenticacion) {
    throw new ErrorAplicacion("No se pudo recuperar la sesión.", 401, "SESION_NO_VALIDA");
  }

  respuesta.status(200).json({
    usuario: datosUsuario(solicitud.autenticacion),
  });
});

autenticacionRutas.post(
  "/cerrar-sesion",
  verificarOrigen,
  requerirAutenticacion,
  async (solicitud, respuesta) => {
    if (!solicitud.autenticacion) {
      throw new ErrorAplicacion("La sesión no es válida.", 401, "SESION_NO_VALIDA");
    }

    await baseDeDatos.sesion.update({
      where: { id: solicitud.autenticacion.sesionId },
      data: { revocadaEn: new Date() },
    });

    respuesta.clearCookie(NOMBRE_COOKIE_SESION, {
      httpOnly: true,
      secure: entorno.NODE_ENV === "production",
      sameSite: entorno.NODE_ENV === "production" ? "none" : "lax",
      path: "/api/v1",
    });

    respuesta.status(200).json({
      mensaje: "Sesión cerrada correctamente.",
    });
  },
);
