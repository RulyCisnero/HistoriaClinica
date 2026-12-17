import { AccionAuditoria, CategoriaDocumento } from "@prisma/client";
import { createReadStream } from "node:fs";
import { access, unlink } from "node:fs/promises";
import { resolve, sep } from "node:path";
import { baseDeDatos } from "../../configuracion/baseDeDatos.js";
import { ErrorAplicacion } from "../../compartido/errores/errorAplicacion.js";
import { directorioDocumentos } from "./documentos.archivos.js";
import type { DatosSubirDocumento } from "./documentos.esquemas.js";

const MIME_POR_CATEGORIA: Record<CategoriaDocumento, string[]> = {
  LABORATORIO: ["application/pdf", "image/jpeg", "image/png", "image/webp"],
  DIAGNOSTICO_POR_IMAGENES: ["application/pdf", "image/jpeg", "image/png", "image/webp"],
  INFORME_MEDICO: ["application/pdf", "image/jpeg", "image/png", "image/webp"],
  ANALISIS: ["application/pdf", "image/jpeg", "image/png", "image/webp"],
  OTRO: ["application/pdf", "image/jpeg", "image/png", "image/webp"],
};

function obtenerRutaSegura(clave: string) {
  const ruta = resolve(directorioDocumentos, clave);
  if (!ruta.startsWith(directorioDocumentos + sep)) {
    throw new ErrorAplicacion("La referencia al archivo no es válida.", 400, "RUTA_ARCHIVO_INVALIDA");
  }
  return ruta;
}

async function validarContenidoArchivo(ruta: string, mime: string) {
  const archivo = await import("node:fs/promises").then(({ readFile }) => readFile(ruta));
  const esPdf = archivo.subarray(0, 5).toString("ascii") === "%PDF-";
  const esJpeg = archivo[0] === 0xff && archivo[1] === 0xd8 && archivo[2] === 0xff;
  const esPng = archivo.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
  const esWebp = archivo.subarray(0, 4).toString("ascii") === "RIFF" &&
    archivo.subarray(8, 12).toString("ascii") === "WEBP";
  const valido =
    (mime === "application/pdf" && esPdf) ||
    (mime === "image/jpeg" && esJpeg) ||
    (mime === "image/png" && esPng) ||
    (mime === "image/webp" && esWebp);
  if (!valido) {
    throw new ErrorAplicacion("El contenido del archivo no coincide con su tipo declarado.", 415, "CONTENIDO_ARCHIVO_INVALIDO");
  }
}

export async function subirDocumento(
  medicoId: string,
  usuarioId: string,
  pacienteId: string,
  datos: DatosSubirDocumento,
  archivo: Express.Multer.File,
) {
  if (!MIME_POR_CATEGORIA[datos.categoria].includes(archivo.mimetype)) {
    await unlink(archivo.path).catch(() => undefined);
    throw new ErrorAplicacion("El tipo de archivo no está permitido para esta categoría.", 415, "TIPO_ARCHIVO_NO_PERMITIDO");
  }

  try {
    await validarContenidoArchivo(archivo.path, archivo.mimetype);
    const nombreArchivo = archivo.originalname
      .replace(/[\/\u0000-\u001f\u007f]/g, "_")
      .trim()
      .slice(0, 255) || "documento";
    const documento = await baseDeDatos.$transaction(async (transaccion) => {
      // Revalidar dentro de la misma transacción evita una ventana TOCTOU
      // entre la comprobación de pertenencia/estado y el alta del documento.
      const paciente = await transaccion.paciente.findFirst({
        where: { id: pacienteId, medicoId, estado: "ACTIVO" },
        select: { id: true },
      });
      if (!paciente) {
        throw new ErrorAplicacion("No se encontró un paciente activo en tu registro.", 404, "PACIENTE_NO_ENCONTRADO");
      }

      if (datos.consultaId) {
        const consulta = await transaccion.consulta.findFirst({
          where: { id: datos.consultaId, medicoId, pacienteId },
          select: { id: true },
        });
        if (!consulta) {
          throw new ErrorAplicacion("La consulta no pertenece al paciente seleccionado.", 400, "CONSULTA_PACIENTE_INVALIDA");
        }
      }

      const creado = await transaccion.documentoClinico.create({
        data: {
          medicoId,
          usuarioId,
          pacienteId,
          ...(datos.consultaId ? { consultaId: datos.consultaId } : {}),
          nombreArchivo,
          categoria: datos.categoria,
          tipoMime: archivo.mimetype,
          tamanioBytes: BigInt(archivo.size),
          claveAlmacenamiento: archivo.filename,
          ...(datos.descripcion ? { descripcion: datos.descripcion } : {}),
        },
      });
      await transaccion.auditoria.create({
        data: {
          medicoId,
          usuarioId,
          entidad: "DOCUMENTO_CLINICO",
          registroId: creado.id,
          accion: AccionAuditoria.CREAR,
          datosNuevos: {
            pacienteId,
            consultaId: datos.consultaId ?? null,
            categoria: datos.categoria,
            tipoMime: archivo.mimetype,
            tamanioBytes: archivo.size,
          },
        },
      });
      return creado;
    });
    return documento;
  } catch (error) {
    await unlink(archivo.path).catch(() => undefined);
    throw error;
  }
}

export async function listarDocumentos(
  medicoId: string,
  usuarioId: string,
  pacienteId: string,
  consultaId?: string,
) {
  const paciente = await baseDeDatos.paciente.findFirst({
    where: { id: pacienteId, medicoId },
    select: { id: true },
  });
  if (!paciente) throw new ErrorAplicacion("No se encontró el paciente solicitado.", 404, "PACIENTE_NO_ENCONTRADO");

  const documentos = await baseDeDatos.documentoClinico.findMany({
    where: { medicoId, pacienteId, ...(consultaId ? { consultaId } : {}) },
    select: {
      id: true,
      consultaId: true,
      nombreArchivo: true,
      categoria: true,
      tipoMime: true,
      tamanioBytes: true,
      descripcion: true,
      creadoEn: true,
    },
    orderBy: { creadoEn: "desc" },
  });

  await baseDeDatos.auditoria.create({
    data: {
      medicoId,
      usuarioId,
      entidad: "DOCUMENTOS_PACIENTE",
      registroId: pacienteId,
      accion: AccionAuditoria.CONSULTAR,
      datosNuevos: { cantidad: documentos.length },
    },
  });
  return documentos.map((documento) => ({
    ...documento,
    tamanioBytes: documento.tamanioBytes.toString(),
  }));
}

export async function obtenerArchivo(
  medicoId: string,
  usuarioId: string,
  documentoId: string,
) {
  const documento = await baseDeDatos.documentoClinico.findFirst({
    where: { id: documentoId, medicoId },
  });
  if (!documento) throw new ErrorAplicacion("No se encontró el documento solicitado.", 404, "DOCUMENTO_NO_ENCONTRADO");

  const ruta = obtenerRutaSegura(documento.claveAlmacenamiento);
  try {
    await access(ruta);
  } catch {
    throw new ErrorAplicacion("El archivo no está disponible en el almacenamiento.", 404, "ARCHIVO_NO_DISPONIBLE");
  }

  await baseDeDatos.auditoria.create({
    data: {
      medicoId,
      usuarioId,
      entidad: "DOCUMENTO_CLINICO",
      registroId: documentoId,
      accion: AccionAuditoria.CONSULTAR,
      datosNuevos: { operacion: "descarga" },
    },
  });
  return {
    documento,
    flujo: createReadStream(ruta),
  };
}
