import { aplicacion } from "./aplicacion.js";
import { baseDeDatos } from "./configuracion/baseDeDatos.js";
import { entorno } from "./configuracion/entorno.js";

const servidor = aplicacion.listen(entorno.PUERTO, () => {
  console.info(`API iniciada en http://localhost:${entorno.PUERTO}`);
  console.info(`Entorno: ${entorno.NODE_ENV}`);
});

const cerrarServidor = (senal: string) => {
  console.info(`Se recibio ${senal}. Cerrando el servidor...`);

  servidor.close(async (error) => {
    if (error) {
      console.error("No se pudo cerrar el servidor correctamente:", error);
      process.exit(1);
    }

    await baseDeDatos.$disconnect();
    process.exit(0);
  });
};

process.on("SIGINT", () => cerrarServidor("SIGINT"));
process.on("SIGTERM", () => cerrarServidor("SIGTERM"));
