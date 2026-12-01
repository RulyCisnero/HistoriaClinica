import { Router } from "express";
import { requerirAutenticacion } from "../../middlewares/requerirAutenticacion.js";
import { verificarOrigen } from "../../middlewares/verificarOrigen.js";
import { recibirArchivoClinico } from "./documentos.archivos.js";
import * as controlador from "./documentos.controlador.js";

export const documentosRutas = Router();

documentosRutas.use(requerirAutenticacion);
documentosRutas.get("/paciente/:pacienteId", controlador.listar);
documentosRutas.post(
  "/paciente/:pacienteId",
  verificarOrigen,
  recibirArchivoClinico,
  controlador.subir,
);
documentosRutas.get("/:documentoId/archivo", controlador.descargar);
