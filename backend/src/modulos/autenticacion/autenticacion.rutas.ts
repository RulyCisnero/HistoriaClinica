import { AccionAuditoria } from "@prisma/client";
import { randomBytes } from "node:crypto";
import { Router } from "express";
import { z } from "zod";
import { entorno } from "../../configuracion/entorno.js";
import { baseDeDatos } from "../../configuracion/baseDeDatos.js";
import { registrarEventoAuditoria } from "../../compartido/auditoria/registrarEvento.js";
import { ErrorAplicacion } from "../../compartido/errores/errorAplicacion.js";
import { crearHashClave, verificarClave } from "../../compartido/seguridad/clave.js";
import {
  limpiarIntentosAcceso,
  registrarFalloAcceso,
  verificarBloqueoAcceso,
} from "../../compartido/seguridad/intentosAcceso.js";
import {
  crearTokenSesion,
  DURACION_SESION_DIAS,
  NOMBRE_COOKIE_SESION,
  obtenerHashToken,
} from "../../compartido/seguridad/sesion.js";
import { requerirAutenticacion } from "../../middlewares/requerirAutenticacion.js";
import { verificarOrigen } from "../../middlewares/verificarOrigen.js";

export const autenticacionRutas = Router();

// Mantiene un costo criptográfico similar cuando el correo no existe.
const HASH_CLAVE_FICTICIA = await crearHashClave(randomBytes(32).toString("hex"));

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

  const { email, clave } = resultado.data;
  const direccionIp = solicitud.ip || "ip-no-disponible";

  if (await verificarBloqueoAcceso(email, direccionIp)) {
    throw new ErrorAplicacion(
      "No se pudo iniciar sesión. Esperá unos minutos e intentá nuevamente.",
      429,
      "ACCESO_TEMPORALMENTE_BLOQUEADO",
    );
  }

  const usuario = await baseDeDatos.usuario.findUnique({
    where: { email },
    include: { medico: true },
  });

  const claveValida = await verificarClave(
    clave,
    usuario?.claveHash ?? HASH_CLAVE_FICTICIA,
  );

  if (!usuario || !usuario.activo || !usuario.medico.activo || !claveValida) {
    await registrarFalloAcceso(email, direccionIp);
    await registrarEventoAuditoria({
      accion: AccionAuditoria.INTENTO_FALLIDO,
      direccionIp,
      ...(usuario
        ? { medicoId: usuario.medicoId, usuarioId: usuario.id }
        : {}),
      datos: { motivo: "credenciales_invalidas" },
    });

    throw new ErrorAplicacion(
      "El correo electrónico o la contraseña son incorrectos.",
      401,
      "CREDENCIALES_INVALIDAS",
    );
  }

  await limpiarIntentosAcceso(email, direccionIp);

  const token = crearTokenSesion();
  const expiraEn = new Date(
    Date.now() + DURACION_SESION_DIAS * 24 * 60 * 60 * 1000,
  );
  const ahora = new Date();

  const sesion = await baseDeDatos.$transaction(async (transaccion) => {
    const nuevaSesion = await transaccion.sesion.create({
      data: {
        usuarioId: usuario.id,
        tokenHash: obtenerHashToken(token),
        expiraEn,
        ultimoUsoEn: ahora,
      },
    });

    await transaccion.usuario.update({
      where: { id: usuario.id },
      data: { ultimoAcceso: ahora },
    });

    await transaccion.auditoria.create({
      data: {
        medicoId: usuario.medicoId,
        usuarioId: usuario.id,
        entidad: "AUTENTICACION",
        accion: AccionAuditoria.INICIAR_SESION,
        direccionIp,
        datosNuevos: { resultado: "exitoso" },
      },
    });

    return nuevaSesion;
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

    const autenticacion = solicitud.autenticacion;
    const direccionIp = solicitud.ip || "ip-no-disponible";

    await baseDeDatos.$transaction(async (transaccion) => {
      await transaccion.sesion.update({
        where: { id: autenticacion.sesionId },
        data: { revocadaEn: new Date() },
      });

      await transaccion.auditoria.create({
        data: {
          medicoId: autenticacion.medicoId,
          usuarioId: autenticacion.usuarioId,
          entidad: "AUTENTICACION",
          accion: AccionAuditoria.CERRAR_SESION,
          direccionIp,
          datosNuevos: { resultado: "exitoso" },
        },
      });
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
