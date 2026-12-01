import cors from "cors";
import express from "express";
import helmet from "helmet";
import { entorno } from "./configuracion/entorno.js";
import { manejarErrores } from "./middlewares/manejarErrores.js";
import { rutaNoEncontrada } from "./middlewares/rutaNoEncontrada.js";
import { saludRutas } from "./modulos/salud/salud.rutas.js";
import { autenticacionRutas } from "./modulos/autenticacion/autenticacion.rutas.js";
import { pacientesRutas } from "./modulos/pacientes/pacientes.rutas.js";
import { agendaRutas } from "./modulos/agenda/agenda.rutas.js";
import { consultasRutas } from "./modulos/consultas/consultas.rutas.js";
import { documentosRutas } from "./modulos/documentos/documentos.rutas.js";

export const aplicacion = express();

aplicacion.disable("x-powered-by");

if (entorno.NODE_ENV === "production") {
  aplicacion.set("trust proxy", 1);
}

aplicacion.use(helmet());
aplicacion.use(
  cors({
    origin: entorno.ORIGEN_FRONTEND,
    credentials: true,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
    allowedHeaders: ["Content-Type", "X-CSRF-Token"],
    exposedHeaders: ["Content-Disposition"],
  }),
);
aplicacion.use(express.json({ limit: "1mb" }));

aplicacion.use("/api/v1/salud", saludRutas);
aplicacion.use("/api/v1/autenticacion", autenticacionRutas);
aplicacion.use("/api/v1/pacientes", pacientesRutas);
aplicacion.use("/api/v1/agenda", agendaRutas);
aplicacion.use("/api/v1/consultas", consultasRutas);
aplicacion.use("/api/v1/documentos", documentosRutas);

aplicacion.use(rutaNoEncontrada);
aplicacion.use(manejarErrores);
