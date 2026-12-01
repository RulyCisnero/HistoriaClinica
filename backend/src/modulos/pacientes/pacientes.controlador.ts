import type { Request, Response } from "express";
import { ErrorAplicacion } from "../../compartido/errores/errorAplicacion.js";
import {
  esquemaActualizarAntecedente,
  esquemaActualizarPaciente,
  esquemaCrearAntecedente,
  esquemaCrearCobertura,
  esquemaCrearPaciente,
  esquemaFinalizarCobertura,
  esquemaId,
  esquemaListarPacientes,
} from "./pacientes.esquemas.js";
import * as servicio from "./pacientes.servicio.js";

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
  return validar(esquemaId.safeParse(identificador));
}

export async function listar(solicitud: Request, respuesta: Response) {
  const identidad = obtenerIdentidad(solicitud);
  const filtros = validar(esquemaListarPacientes.safeParse(solicitud.query));
  respuesta.status(200).json(await servicio.listarPacientes(identidad.medicoId, identidad.usuarioId, filtros));
}

export async function obtener(solicitud: Request, respuesta: Response) {
  const identidad = obtenerIdentidad(solicitud);
  const paciente = await servicio.obtenerPaciente(
    identidad.medicoId,
    obtenerId(solicitud.params.pacienteId ?? ""),
    identidad.usuarioId,
  );
  respuesta.status(200).json({ paciente });
}

export async function crear(solicitud: Request, respuesta: Response) {
  const identidad = obtenerIdentidad(solicitud);
  const datos = validar(esquemaCrearPaciente.safeParse(solicitud.body));
  const paciente = await servicio.crearPaciente(identidad.medicoId, datos, identidad.usuarioId);
  respuesta.status(201).json({ mensaje: "Paciente creado correctamente.", paciente });
}

export async function actualizar(solicitud: Request, respuesta: Response) {
  const identidad = obtenerIdentidad(solicitud);
  const datos = validar(esquemaActualizarPaciente.safeParse(solicitud.body));
  const paciente = await servicio.actualizarPaciente(
    identidad.medicoId,
    obtenerId(solicitud.params.pacienteId ?? ""),
    datos,
    identidad.usuarioId,
  );
  respuesta.status(200).json({ mensaje: "Paciente actualizado correctamente.", paciente });
}

export async function agregarAntecedente(solicitud: Request, respuesta: Response) {
  const identidad = obtenerIdentidad(solicitud);
  const datos = validar(esquemaCrearAntecedente.safeParse(solicitud.body));
  const antecedente = await servicio.crearAntecedente(
    identidad.medicoId,
    obtenerId(solicitud.params.pacienteId ?? ""),
    datos,
    identidad.usuarioId,
  );
  respuesta.status(201).json({ mensaje: "Antecedente registrado correctamente.", antecedente });
}

export async function actualizarAntecedente(solicitud: Request, respuesta: Response) {
  const identidad = obtenerIdentidad(solicitud);
  const datos = validar(esquemaActualizarAntecedente.safeParse(solicitud.body));
  const antecedente = await servicio.actualizarAntecedente(
    identidad.medicoId,
    obtenerId(solicitud.params.pacienteId ?? ""),
    obtenerId(solicitud.params.antecedenteId ?? ""),
    datos,
    identidad.usuarioId,
  );
  respuesta.status(200).json({ mensaje: "Antecedente actualizado correctamente.", antecedente });
}

export async function agregarCobertura(solicitud: Request, respuesta: Response) {
  const identidad = obtenerIdentidad(solicitud);
  const datos = validar(esquemaCrearCobertura.safeParse(solicitud.body));
  const cobertura = await servicio.crearCobertura(
    identidad.medicoId,
    obtenerId(solicitud.params.pacienteId ?? ""),
    datos,
    identidad.usuarioId,
  );
  respuesta.status(201).json({ mensaje: "Cobertura registrada correctamente.", cobertura });
}

export async function finalizarCobertura(solicitud: Request, respuesta: Response) {
  const identidad = obtenerIdentidad(solicitud);
  const datos = validar(esquemaFinalizarCobertura.safeParse(solicitud.body));
  const cobertura = await servicio.finalizarCobertura(
    identidad.medicoId,
    obtenerId(solicitud.params.pacienteId ?? ""),
    obtenerId(solicitud.params.coberturaId ?? ""),
    datos.vigenteHasta,
    identidad.usuarioId,
  );
  respuesta.status(200).json({ mensaje: "Cobertura finalizada correctamente.", cobertura });
}
