import type { RequestHandler } from "express";

export const rutaNoEncontrada: RequestHandler = (solicitud, respuesta) => {
  respuesta.status(404).json({
    error: {
      codigo: "RUTA_NO_ENCONTRADA",
      mensaje: `No existe la ruta ${solicitud.method} ${solicitud.originalUrl}.`,
    },
  });
};
