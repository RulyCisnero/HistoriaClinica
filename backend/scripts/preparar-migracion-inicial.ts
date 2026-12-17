import { access, mkdir, readFile, writeFile } from "node:fs/promises";
import { constants } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const directorioBackend = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const archivoBase = resolve(directorioBackend, "prisma/migracion_inicial_revision.sql");
const archivoRestricciones = resolve(directorioBackend, "prisma/RESTRICCIONES_COMPLEMENTARIAS.sql");
const directorioMigraciones = resolve(directorioBackend, "prisma/migrations");
const directorioInicial = resolve(directorioMigraciones, "20261216_inicial");
const archivoFinal = resolve(directorioInicial, "migration.sql");
const archivoBloqueo = resolve(directorioMigraciones, "migration_lock.toml");

async function existe(ruta: string): Promise<boolean> {
  try {
    await access(ruta, constants.F_OK);
    return true;
  } catch {
    return false;
  }
}

async function ejecutar(): Promise<void> {
  if (!(await existe(archivoBase))) {
    throw new Error(
      "No se encontró prisma/migracion_inicial_revision.sql. Primero generá el SQL base con prisma migrate diff.",
    );
  }
  if (!(await existe(archivoRestricciones))) {
    throw new Error("No se encontró RESTRICCIONES_COMPLEMENTARIAS.sql.");
  }
  if (await existe(archivoFinal)) {
    throw new Error("La migración inicial ya existe. No se sobrescribió ningún archivo.");
  }

  const [sqlBase, sqlRestricciones] = await Promise.all([
    readFile(archivoBase, "utf8"),
    readFile(archivoRestricciones, "utf8"),
  ]);

  const tablasRequeridas = [
    '"medicos"',
    '"usuarios"',
    '"intentos_acceso"',
    '"pacientes"',
    '"consultas"',
    '"diagnosticos_consulta"',
    '"consultas_urologia"',
    '"consultas_reumatologia"',
    '"rectificaciones_consulta"',
    '"documentos_clinicos"',
    '"auditoria"',
  ];
  const faltantes = tablasRequeridas.filter((tabla) => !sqlBase.includes(`CREATE TABLE ${tabla}`));
  if (faltantes.length > 0) {
    throw new Error(`El SQL base no contiene todas las tablas esperadas: ${faltantes.join(", ")}`);
  }

  if (!sqlBase.includes('CREATE TYPE "estado_consulta"')) {
    throw new Error('El SQL base no contiene el enum "estado_consulta".');
  }

  const contenidoFinal = [
    "-- MIGRACIÓN INICIAL COMPLETA: esquema Prisma + restricciones PostgreSQL.",
    "-- Generada localmente. Revisar antes de aplicarla a cualquier base de datos.",
    sqlBase.trimEnd(),
    "",
    "-- ============================================================",
    "-- RESTRICCIONES, ÍNDICES Y PROTECCIONES ADICIONALES",
    "-- ============================================================",
    sqlRestricciones.trim(),
    "",
  ].join("\n");

  await mkdir(directorioInicial, { recursive: true });
  await writeFile(archivoFinal, contenidoFinal, { encoding: "utf8", flag: "wx" });

  if (!(await existe(archivoBloqueo))) {
    await writeFile(archivoBloqueo, 'provider = "postgresql"\n', { encoding: "utf8", flag: "wx" });
  } else {
    const bloqueo = await readFile(archivoBloqueo, "utf8");
    if (!bloqueo.includes('provider = "postgresql"')) {
      throw new Error("migration_lock.toml existe pero no declara PostgreSQL; revisalo manualmente.");
    }
  }

  console.info("Migración inicial preparada, sin conectarse ni modificar Neon:");
  console.info("prisma/migrations/20261216_inicial/migration.sql");
  console.info("Revisá el SQL generado antes de ejecutar cualquier migración.");
}

ejecutar().catch((error: unknown) => {
  console.error(
    "No se pudo preparar la migración inicial:",
    error instanceof Error ? error.message : "Error desconocido.",
  );
  process.exitCode = 1;
});
