import { randomUUID } from "node:crypto";
import { mkdir } from "node:fs/promises";
import { resolve } from "node:path";
import multer from "multer";
import type { RequestHandler } from "express";
import { entorno } from "../../configuracion/entorno.js";
import { ErrorAplicacion } from "../../compartido/errores/errorAplicacion.js";

const TAMANIO_MAXIMO = 15 * 1024 * 1024;
const TIPOS_PERMITIDOS = new Set(["application/pdf", "image/jpeg", "image/png", "image/webp"]);
export const directorioDocumentos = resolve(process.cwd(), entorno.ALMACENAMIENTO_PRIVADO);

const almacenamiento = multer.diskStorage({
  destination: (_solicitud, _archivo, callback) => {
    mkdir(directorioDocumentos, { recursive: true })
      .then(() => callback(null, directorioDocumentos))
      .catch((error: Error) => callback(error, directorioDocumentos));
  },
  filename: (_solicitud, _archivo, callback) => callback(null, `${randomUUID()}.bin`),
});

const carga = multer({
  storage: almacenamiento,
  limits: { fileSize: TAMANIO_MAXIMO, files: 1 },
  fileFilter: (_solicitud, archivo, callback) => {
    if (!TIPOS_PERMITIDOS.has(archivo.mimetype)) {
      callback(new ErrorAplicacion("Solo se permiten archivos PDF, JPG, PNG o WEBP.", 415, "TIPO_ARCHIVO_NO_PERMITIDO"));
      return;
    }
    callback(null, true);
  },
});

export const recibirArchivoClinico: RequestHandler = (solicitud, respuesta, siguiente) => {
  carga.single("archivo")(solicitud, respuesta, (error: unknown) => {
    if (error instanceof multer.MulterError) {
      const mensaje = error.code === "LIMIT_FILE_SIZE"
        ? "El archivo supera el límite de 15 MB."
        : "No se pudo procesar el archivo enviado.";
      siguiente(new ErrorAplicacion(mensaje, 400, error.code));
      return;
    }
    if (error) {
      siguiente(error);
      return;
    }
    siguiente();
  });
};
