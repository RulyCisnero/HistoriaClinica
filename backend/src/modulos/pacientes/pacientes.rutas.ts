import { Router } from "express";
import { requerirAutenticacion } from "../../middlewares/requerirAutenticacion.js";
import { verificarOrigen } from "../../middlewares/verificarOrigen.js";
import * as controlador from "./pacientes.controlador.js";

export const pacientesRutas = Router();

pacientesRutas.use(requerirAutenticacion);

pacientesRutas.get("/", controlador.listar);
pacientesRutas.post("/", verificarOrigen, controlador.crear);
pacientesRutas.get("/:pacienteId", controlador.obtener);
pacientesRutas.patch("/:pacienteId", verificarOrigen, controlador.actualizar);

pacientesRutas.post("/:pacienteId/antecedentes", verificarOrigen, controlador.agregarAntecedente);
pacientesRutas.patch(
  "/:pacienteId/antecedentes/:antecedenteId",
  verificarOrigen,
  controlador.actualizarAntecedente,
);

pacientesRutas.post("/:pacienteId/coberturas", verificarOrigen, controlador.agregarCobertura);
pacientesRutas.post(
  "/:pacienteId/coberturas/:coberturaId/finalizar",
  verificarOrigen,
  controlador.finalizarCobertura,
);
