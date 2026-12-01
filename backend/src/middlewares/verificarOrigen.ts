import type { RequestHandler } from "express";
import { entorno } from "../configuracion/entorno.js";
import { ErrorAplicacion } from "../compartido/errores/errorAplicacion.js";

const METODOS_QUE_MODIFICAN = new Set(["POST", "PUT", "PATCH", "DELETE"]);

export const verificarOrigen: RequestHandler = (solicitud, _respuesta, siguiente) => {
  if (!METODOS_QUE_MODIFICAN.has(solicitud.method)) {
    siguiente();
    return;
  }

  const origen = solicitud.get("origin");

  if (!origen || origen !== entorno.ORIGEN_FRONTEND) {
    siguiente(
      new ErrorAplicacion(
        "El origen de la solicitud no está autorizado.",
        403,
        "ORIGEN_NO_AUTORIZADO",
      ),
    );
    return;
  }

  siguiente();
};
