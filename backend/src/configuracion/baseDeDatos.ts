import { PrismaClient } from "@prisma/client";
import { entorno } from "./entorno.js";

const prismaGlobal = globalThis as typeof globalThis & {
  clientePrisma?: PrismaClient;
};

export const baseDeDatos =
  prismaGlobal.clientePrisma ??
  new PrismaClient({
    log: entorno.NODE_ENV === "development" ? ["warn", "error"] : ["error"],
  });

if (entorno.NODE_ENV !== "production") {
  prismaGlobal.clientePrisma = baseDeDatos;
}
