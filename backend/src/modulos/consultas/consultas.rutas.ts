import { Router } from "express";
import { requerirAutenticacion } from "../../middlewares/requerirAutenticacion.js";
import { verificarOrigen } from "../../middlewares/verificarOrigen.js";
import * as controlador from "./consultas.controlador.js";

export const consultasRutas = Router();

consultasRutas.use(requerirAutenticacion);
consultasRutas.get("/paciente/:pacienteId", controlador.listarPorPaciente);
consultasRutas.post("/", verificarOrigen, controlador.crear);
consultasRutas.get("/:consultaId", controlador.obtener);
consultasRutas.patch("/:consultaId", verificarOrigen, controlador.actualizar);
consultasRutas.post("/:consultaId/finalizar", verificarOrigen, controlador.finalizar);
consultasRutas.post("/:consultaId/rectificaciones", verificarOrigen, controlador.rectificar);
