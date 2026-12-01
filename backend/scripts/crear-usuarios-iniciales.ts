import "dotenv/config";
import { Especialidad, PrismaClient } from "@prisma/client";
import { z } from "zod";
import { crearHashClave } from "../src/compartido/seguridad/clave.js";

const esquemaEntorno = z.object({
  MEDICO_UROLOGIA_EMAIL: z.string().trim().email(),
  MEDICO_UROLOGIA_CLAVE: z.string().min(14).max(128),
  MEDICO_REUMATOLOGIA_EMAIL: z.string().trim().email(),
  MEDICO_REUMATOLOGIA_CLAVE: z.string().min(14).max(128),
});

const resultado = esquemaEntorno.safeParse(process.env);

if (!resultado.success) {
  console.error("Faltan variables o no cumplen los requisitos para crear las cuentas iniciales.");
  process.exit(1);
}

const datos = resultado.data;
const prisma = new PrismaClient();

async function ejecutar(): Promise<void> {
  const emailUrologia = datos.MEDICO_UROLOGIA_EMAIL.toLowerCase();
  const emailReumatologia = datos.MEDICO_REUMATOLOGIA_EMAIL.toLowerCase();

  if (emailUrologia === emailReumatologia) {
    throw new Error("Las cuentas iniciales deben tener correos diferentes.");
  }

  const cuentasExistentes = await prisma.usuario.findMany({
    where: { email: { in: [emailUrologia, emailReumatologia] } },
    select: { email: true },
  });

  if (cuentasExistentes.length > 0) {
    throw new Error("Una o más cuentas ya existen. El proceso no modifica cuentas existentes.");
  }

  const [hashUrologia, hashReumatologia] = await Promise.all([
    crearHashClave(datos.MEDICO_UROLOGIA_CLAVE),
    crearHashClave(datos.MEDICO_REUMATOLOGIA_CLAVE),
  ]);

  await prisma.$transaction(async (transaccion) => {
    const medicoUrologia = await transaccion.medico.create({
      data: {
        nombre: "Martín",
        apellido: "López",
        especialidad: Especialidad.UROLOGIA,
      },
    });

    await transaccion.usuario.create({
      data: {
        medicoId: medicoUrologia.id,
        email: emailUrologia,
        claveHash: hashUrologia,
      },
    });

    const medicoReumatologia = await transaccion.medico.create({
      data: {
        nombre: "Laura",
        apellido: "Méndez",
        especialidad: Especialidad.REUMATOLOGIA,
      },
    });

    await transaccion.usuario.create({
      data: {
        medicoId: medicoReumatologia.id,
        email: emailReumatologia,
        claveHash: hashReumatologia,
      },
    });
  });

  console.info("Las dos cuentas iniciales se crearon correctamente.");
  console.info("Por seguridad, eliminá las variables de contraseña del entorno después de ejecutar el proceso.");
}

ejecutar()
  .catch((error: unknown) => {
    console.error("No se pudieron crear las cuentas iniciales:", error instanceof Error ? error.message : "Error desconocido.");
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
