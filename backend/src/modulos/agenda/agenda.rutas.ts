import { Router } from "express";
import { requerirAutenticacion } from "../../middlewares/requerirAutenticacion.js";
import { verificarOrigen } from "../../middlewares/verificarOrigen.js";
import * as controlador from "./agenda.controlador.js";

export const agendaRutas = Router();

agendaRutas.use(requerirAutenticacion);

agendaRutas.get("/horarios", controlador.listarHorarios);
agendaRutas.post("/horarios", verificarOrigen, controlador.crearHorario);
agendaRutas.patch("/horarios/:horarioId", verificarOrigen, controlador.actualizarHorario);
agendaRutas.post("/ausencias", verificarOrigen, controlador.crearAusencia);
agendaRutas.get("/agenda", controlador.consultarAgenda);
agendaRutas.post("/turnos", verificarOrigen, controlador.crearTurno);
agendaRutas.patch("/turnos/:turnoId/reprogramar", verificarOrigen, controlador.reprogramarTurno);
agendaRutas.patch("/turnos/:turnoId/estado", verificarOrigen, controlador.cambiarEstadoTurno);
agendaRutas.get("/turnos/:turnoId/historial", controlador.historialTurno);
