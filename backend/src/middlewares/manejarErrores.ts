import type { ErrorRequestHandler } from "express";
import { ErrorAplicacion } from "../compartido/errores/errorAplicacion.js";
import { entorno } from "../configuracion/entorno.js";

export const manejarErrores: ErrorRequestHandler = (error, _solicitud, respuesta, _siguiente) => {
  if (error instanceof ErrorAplicacion) {
    respuesta.status(error.estadoHttp).json({
      error: {
        codigo: error.codigo,
        mensaje: error.message,
      },
    });
    return;
  }

  console.error("Error no controlado:", error);

  respuesta.status(500).json({
    error: {
      codigo: "ERROR_INTERNO",
      mensaje:
        entorno.NODE_ENV === "production"
          ? "Ocurrio un error interno."
          : error instanceof Error
            ? error.message
            : "Error desconocido.",
    },
  });
};
