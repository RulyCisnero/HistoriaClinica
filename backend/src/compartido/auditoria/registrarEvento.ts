import type { AccionAuditoria, Prisma } from "@prisma/client";
import { baseDeDatos } from "../../configuracion/baseDeDatos.js";

interface DatosEventoAuditoria {
  accion: AccionAuditoria;
  direccionIp?: string;
  medicoId?: string;
  usuarioId?: string;
  datos?: Prisma.InputJsonValue;
}

export async function registrarEventoAuditoria(
  evento: DatosEventoAuditoria,
): Promise<void> {
  await baseDeDatos.auditoria.create({
    data: {
      entidad: "AUTENTICACION",
      accion: evento.accion,
      ...(evento.direccionIp ? { direccionIp: evento.direccionIp } : {}),
      ...(evento.medicoId ? { medicoId: evento.medicoId } : {}),
      ...(evento.usuarioId ? { usuarioId: evento.usuarioId } : {}),
      ...(evento.datos ? { datosNuevos: evento.datos } : {}),
    },
  });
}
