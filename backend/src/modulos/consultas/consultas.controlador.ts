import type { Request, Response } from "express";
import { ErrorAplicacion } from "../../compartido/errores/errorAplicacion.js";
import {
  esquemaActualizarConsulta,
  esquemaCrearConsulta,
  esquemaIdConsulta,
  esquemaRectificarConsulta,
} from "./consultas.esquemas.js";
import * as servicio from "./consultas.servicio.js";

function obtenerIdentidad(solicitud: Request) {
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

function obtenerId(valor: string | string[] | undefined): string {
  const identificador = Array.isArray(valor) ? valor[0] ?? "" : valor ?? "";
  return validar(esquemaIdConsulta.safeParse(identificador));
}

export async function crear(solicitud: Request, respuesta: Response) {
  const identidad = obtenerIdentidad(solicitud);
  const datos = validar(esquemaCrearConsulta.safeParse(solicitud.body));
  const consulta = await servicio.crearConsulta(
    identidad.medicoId,
    identidad.usuarioId,
    identidad.especialidad,
    datos,
  );
  respuesta.status(201).json({ mensaje: "Borrador de consulta creado correctamente.", consulta });
}

export async function listarPorPaciente(solicitud: Request, respuesta: Response) {
  const identidad = obtenerIdentidad(solicitud);
  const pacienteId = obtenerId(solicitud.params.pacienteId);
  const incluirBorradores = solicitud.query.incluirBorradores !== "false";
  const consultas = await servicio.listarConsultasPaciente(
    identidad.medicoId,
    identidad.usuarioId,
    pacienteId,
    incluirBorradores,
  );
  respuesta.status(200).json({ consultas });
}

export async function obtener(solicitud: Request, respuesta: Response) {
  const identidad = obtenerIdentidad(solicitud);
  const consulta = await servicio.obtenerConsulta(
    identidad.medicoId,
    identidad.usuarioId,
    obtenerId(solicitud.params.consultaId),
  );
  respuesta.status(200).json({ consulta });
}

export async function actualizar(solicitud: Request, respuesta: Response) {
  const identidad = obtenerIdentidad(solicitud);
  const datos = validar(esquemaActualizarConsulta.safeParse(solicitud.body));
  const consulta = await servicio.actualizarConsulta(
    identidad.medicoId,
    identidad.usuarioId,
    identidad.especialidad,
    obtenerId(solicitud.params.consultaId),
    datos,
  );
  respuesta.status(200).json({ mensaje: "Borrador actualizado correctamente.", consulta });
}

export async function finalizar(solicitud: Request, respuesta: Response) {
  const identidad = obtenerIdentidad(solicitud);
  const consulta = await servicio.finalizarConsulta(
    identidad.medicoId,
    identidad.usuarioId,
    obtenerId(solicitud.params.consultaId),
  );
  respuesta.status(200).json({ mensaje: "Consulta finalizada y bloqueada para edición.", consulta });
}

export async function rectificar(solicitud: Request, respuesta: Response) {
  const identidad = obtenerIdentidad(solicitud);
  const datos = validar(esquemaRectificarConsulta.safeParse(solicitud.body));
  const rectificacion = await servicio.rectificarConsulta(
    identidad.medicoId,
    identidad.usuarioId,
    obtenerId(solicitud.params.consultaId),
    datos,
  );
  respuesta.status(201).json({ mensaje: "Rectificación registrada sin modificar el original.", rectificacion });
}
