import "dotenv/config";
import { z } from "zod";

const esquemaEntorno = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  PUERTO: z.coerce.number().int().positive().default(3000),
  DATABASE_URL: z.string().min(1, "Falta configurar DATABASE_URL"),
  ORIGEN_FRONTEND: z.string().url().default("http://localhost:5173"),
  ALMACENAMIENTO_PRIVADO: z.string().min(1).default(".datos/documentos"),
});

const resultadoEntorno = esquemaEntorno.safeParse(process.env);

if (!resultadoEntorno.success) {
  console.error("La configuracion del entorno no es valida:");
  console.error(z.treeifyError(resultadoEntorno.error));
  process.exit(1);
}

export const entorno = resultadoEntorno.data;
