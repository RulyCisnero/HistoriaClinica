import { EstadoConsulta } from "@prisma/client";
import type { RequestHandler } from "express";
import { baseDeDatos } from "../configuracion/baseDeDatos.js";
import { ErrorAplicacion } from "../compartido/errores/errorAplicacion.js";
import {
  NOMBRE_COOKIE_SESION,
  leerCookie,
  obtenerHashToken,
} from "../compartido/seguridad/sesion.js";

export const requerirAutenticacion: RequestHandler = async (
  solicitud,
  respuesta,
  siguiente,
) => {
  try {
    const token = leerCookie(
      solicitud.headers.cookie,
      NOMBRE_COOKIE_SESION,
    );

    if (!token) {
      throw new ErrorAplicacion(
        "La sesión no está iniciada o expiró.",
        401,
        "SESION_NO_VALIDA",
      );
    }

    const sesion = await baseDeDatos.sesion.findUnique({
      where: { tokenHash: obtenerHashToken(token) },
      include: {
        usuario: {
          include: { medico: true },
        },
      },
    });

    const ahora = new Date();

    if (
      !sesion ||
      sesion.revocadaEn ||
      sesion.expiraEn <= ahora ||
      !sesion.usuario.activo ||
      !sesion.usuario.medico.activo
    ) {
      if (sesion && !sesion.revocadaEn) {
        await baseDeDatos.sesion.update({
          where: { id: sesion.id },
          data: { revocadaEn: ahora },
        });
      }

      respuesta.clearCookie(NOMBRE_COOKIE_SESION, {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: process.env.NODE_ENV === "production" ? "none" : "lax",
        path: "/api/v1",
      });

      throw new ErrorAplicacion(
        "La sesión no está iniciada o expiró.",
        401,
        "SESION_NO_VALIDA",
      );
    }

    solicitud.autenticacion = {
      sesionId: sesion.id,
      usuarioId: sesion.usuario.id,
      medicoId: sesion.usuario.medicoId,
      email: sesion.usuario.email,
      nombre: sesion.usuario.medico.nombre,
      apellido: sesion.usuario.medico.apellido,
      especialidad: sesion.usuario.medico.especialidad,
    };

    const ultimoUso = sesion.ultimoUsoEn?.getTime() ?? 0;
    if (ahora.getTime() - ultimoUso > 5 * 60 * 1000) {
      await baseDeDatos.sesion.update({
        where: { id: sesion.id },
        data: { ultimoUsoEn: ahora },
      });
    }

    siguiente();
  } catch (error) {
    siguiente(error);
  }
};
