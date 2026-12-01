import type { NextFunction, Request, Response } from "express";
import { ErrorAplicacion } from "../../compartido/errores/errorAplicacion.js";
import {
  esquemaIdDocumento,
  esquemaListarDocumentos,
  esquemaSubirDocumento,
} from "./documentos.esquemas.js";
import * as servicio from "./documentos.servicio.js";

function obtenerIdentidad(solicitud: Request) {
  if (!solicitud.autenticacion) {
    throw new ErrorAplicacion("Se requiere una sesión válida.", 401, "SESION_NO_VALIDA");
  }
  return solicitud.autenticacion;
}

function validar<T>(resultado: { success: true; data: T } | { success: false }): T {
  if (!resultado.success) throw new ErrorAplicacion("Los datos enviados no son válidos.", 400, "DATOS_INVALIDOS");
  return resultado.data;
}

function obtenerId(valor: string | string[] | undefined) {
  const identificador = Array.isArray(valor) ? valor[0] ?? "" : valor ?? "";
  return validar(esquemaIdDocumento.safeParse(identificador));
}

export async function subir(solicitud: Request, respuesta: Response) {
  const identidad = obtenerIdentidad(solicitud);
  if (!solicitud.file) {
    throw new ErrorAplicacion("Tenés que adjuntar un archivo.", 400, "ARCHIVO_REQUERIDO");
  }
  const datos = validar(esquemaSubirDocumento.safeParse(solicitud.body));
  const documento = await servicio.subirDocumento(
    identidad.medicoId,
    identidad.usuarioId,
    obtenerId(solicitud.params.pacienteId),
    datos,
    solicitud.file,
  );
  respuesta.status(201).json({ mensaje: "Documento clínico guardado correctamente.", documento: {
    id: documento.id,
    pacienteId: documento.pacienteId,
    consultaId: documento.consultaId,
    nombreArchivo: documento.nombreArchivo,
    categoria: documento.categoria,
    tipoMime: documento.tipoMime,
    tamanioBytes: documento.tamanioBytes.toString(),
    descripcion: documento.descripcion,
    creadoEn: documento.creadoEn,
  } });
}

export async function listar(solicitud: Request, respuesta: Response) {
  const identidad = obtenerIdentidad(solicitud);
  const filtros = validar(esquemaListarDocumentos.safeParse(solicitud.query));
  const documentos = await servicio.listarDocumentos(
    identidad.medicoId,
    identidad.usuarioId,
    obtenerId(solicitud.params.pacienteId),
    filtros.consultaId,
  );
  respuesta.status(200).json({ documentos });
}

export async function descargar(solicitud: Request, respuesta: Response, siguiente: NextFunction) {
  try {
    const identidad = obtenerIdentidad(solicitud);
    const { documento, flujo } = await servicio.obtenerArchivo(
      identidad.medicoId,
      identidad.usuarioId,
      obtenerId(solicitud.params.documentoId),
    );
    respuesta.setHeader("Content-Type", documento.tipoMime);
    respuesta.setHeader("X-Content-Type-Options", "nosniff");
    respuesta.setHeader("Content-Disposition", `attachment; filename*=UTF-8''${encodeURIComponent(documento.nombreArchivo)}`);
    flujo.on("error", siguiente);
    flujo.pipe(respuesta);
  } catch (error) {
    siguiente(error);
  }
}
