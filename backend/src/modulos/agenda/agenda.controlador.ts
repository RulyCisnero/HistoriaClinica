import type { Request, Response } from "express";
import { ErrorAplicacion } from "../../compartido/errores/errorAplicacion.js";
import {
  esquemaActualizarHorario,
  esquemaCambiarEstadoTurno,
  esquemaConsultarAgenda,
  esquemaCrearAusencia,
  esquemaCrearHorario,
  esquemaCrearTurno,
  esquemaIdAgenda,
  esquemaReprogramarTurno,
} from "./agenda.esquemas.js";
import * as servicio from "./agenda.servicio.js";

function identidadDe(solicitud: Request) {
  if (!solicitud.autenticacion) {
    throw new ErrorAplicacion("Se requiere una sesión válida.", 401, "SESION_NO_VALIDA");
  }
  return solicitud.autenticacion;
}

function validar<T>(resultado: { success: true; data: T } | { success: false }): T {
  if (!resultado.success) {
    throw new ErrorAplicacion("Los datos enviados no son válidos.", 400, "DATOS_INVALIDOS");
  }
  return resultado.data;
}

function idDe(valor: string | string[] | undefined): string {
  const identificador = Array.isArray(valor) ? valor[0] ?? "" : valor ?? "";
  return validar(esquemaIdAgenda.safeParse(identificador));
}

export async function listarHorarios(solicitud: Request, respuesta: Response) {
  respuesta.status(200).json({ horarios: await servicio.listarHorarios(identidadDe(solicitud).medicoId) });
}

export async function crearHorario(solicitud: Request, respuesta: Response) {
  const identidad = identidadDe(solicitud);
  const datos = validar(esquemaCrearHorario.safeParse(solicitud.body));
  const horario = await servicio.crearHorario(identidad.medicoId, identidad.usuarioId, datos);
  respuesta.status(201).json({ mensaje: "Horario creado correctamente.", horario });
}

export async function actualizarHorario(solicitud: Request, respuesta: Response) {
  const identidad = identidadDe(solicitud);
  const datos = validar(esquemaActualizarHorario.safeParse(solicitud.body));
  const horario = await servicio.actualizarHorario(
    identidad.medicoId,
    identidad.usuarioId,
    idDe(solicitud.params.horarioId ?? ""),
    datos,
  );
  respuesta.status(200).json({ mensaje: "Horario actualizado correctamente.", horario });
}

export async function crearAusencia(solicitud: Request, respuesta: Response) {
  const identidad = identidadDe(solicitud);
  const datos = validar(esquemaCrearAusencia.safeParse(solicitud.body));
  const ausencia = await servicio.crearAusencia(identidad.medicoId, identidad.usuarioId, datos);
  respuesta.status(201).json({ mensaje: "Ausencia registrada correctamente.", ausencia });
}

export async function crearTurno(solicitud: Request, respuesta: Response) {
  const identidad = identidadDe(solicitud);
  const datos = validar(esquemaCrearTurno.safeParse(solicitud.body));
  const turno = await servicio.crearTurno(identidad.medicoId, identidad.usuarioId, datos);
  respuesta.status(201).json({ mensaje: "Turno creado correctamente.", turno });
}

export async function reprogramarTurno(solicitud: Request, respuesta: Response) {
  const identidad = identidadDe(solicitud);
  const datos = validar(esquemaReprogramarTurno.safeParse(solicitud.body));
  const turno = await servicio.reprogramarTurno(
    identidad.medicoId,
    identidad.usuarioId,
    idDe(solicitud.params.turnoId ?? ""),
    datos,
  );
  respuesta.status(200).json({ mensaje: "Turno reprogramado correctamente.", turno });
}

export async function cambiarEstadoTurno(solicitud: Request, respuesta: Response) {
  const identidad = identidadDe(solicitud);
  const datos = validar(esquemaCambiarEstadoTurno.safeParse(solicitud.body));
  const turno = await servicio.cambiarEstadoTurno(
    identidad.medicoId,
    identidad.usuarioId,
    idDe(solicitud.params.turnoId ?? ""),
    datos,
  );
  respuesta.status(200).json({ mensaje: "Estado del turno actualizado.", turno });
}

export async function consultarAgenda(solicitud: Request, respuesta: Response) {
  const identidad = identidadDe(solicitud);
  const filtros = validar(esquemaConsultarAgenda.safeParse(solicitud.query));
  respuesta.status(200).json(await servicio.consultarAgenda(identidad.medicoId, identidad.usuarioId, filtros));
}

export async function historialTurno(solicitud: Request, respuesta: Response) {
  const identidad = identidadDe(solicitud);
  const historial = await servicio.obtenerHistorialTurno(
    identidad.medicoId,
    identidad.usuarioId,
    idDe(solicitud.params.turnoId ?? ""),
  );
  respuesta.status(200).json({ historial });
}
