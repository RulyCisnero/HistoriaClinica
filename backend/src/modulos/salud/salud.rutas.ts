import { Router } from "express";
import { baseDeDatos } from "../../configuracion/baseDeDatos.js";

export const saludRutas = Router();

saludRutas.get("/", async (_solicitud, respuesta) => {
  try {
    await baseDeDatos.$queryRaw`SELECT 1`;

    respuesta.status(200).json({
      estado: "operativo",
      mensaje: "La API y la base de datos estan disponibles.",
      servicios: {
        api: "operativa",
        baseDeDatos: "conectada",
      },
      fechaHora: new Date().toISOString(),
    });
  } catch {
    respuesta.status(503).json({
      estado: "degradado",
      mensaje: "La API esta activa, pero no puede conectarse a la base de datos.",
      servicios: {
        api: "operativa",
        baseDeDatos: "no disponible",
      },
      fechaHora: new Date().toISOString(),
    });
  }
});
