import { createHash } from "node:crypto";
import { baseDeDatos } from "../../configuracion/baseDeDatos.js";

const INTENTOS_CUENTA_MAXIMOS = 5;
const INTENTOS_IP_MAXIMOS = 20;
const VENTANA_BLOQUEO_MS = 15 * 60 * 1000;

function crearClave(tipo: "CUENTA" | "IP", valor: string): string {
  return createHash("sha256")
    .update(`${tipo}:${valor.trim().toLowerCase()}`)
    .digest("hex");
}

export async function verificarBloqueoAcceso(
  correo: string,
  direccionIp: string,
): Promise<boolean> {
  const claves = [
    crearClave("CUENTA", correo),
    crearClave("IP", direccionIp),
  ];

  const ahora = new Date();
  const registros = await baseDeDatos.intentoAcceso.findMany({
    where: { claveHash: { in: claves } },
    select: { claveHash: true, bloqueadoHasta: true },
  });

  const bloqueado = registros.some(
    (registro) => registro.bloqueadoHasta && registro.bloqueadoHasta > ahora,
  );

  if (!bloqueado) {
    await baseDeDatos.intentoAcceso.updateMany({
      where: {
        claveHash: { in: claves },
        bloqueadoHasta: { lte: ahora },
      },
      data: { cantidad: 0, bloqueadoHasta: null },
    });
  }

  return bloqueado;
}

export async function registrarFalloAcceso(
  correo: string,
  direccionIp: string,
): Promise<void> {
  const claves = [
    {
      claveHash: crearClave("CUENTA", correo),
      maximo: INTENTOS_CUENTA_MAXIMOS,
    },
    {
      claveHash: crearClave("IP", direccionIp),
      maximo: INTENTOS_IP_MAXIMOS,
    },
  ];

  const ahora = new Date();

  await baseDeDatos.$transaction(async (transaccion) => {
    for (const clave of claves) {
      const registro = await transaccion.intentoAcceso.upsert({
        where: { claveHash: clave.claveHash },
        create: { claveHash: clave.claveHash, cantidad: 1 },
        update: { cantidad: { increment: 1 } },
      });

      if (registro.cantidad >= clave.maximo) {
        await transaccion.intentoAcceso.update({
          where: { id: registro.id },
          data: {
            bloqueadoHasta: new Date(ahora.getTime() + VENTANA_BLOQUEO_MS),
          },
        });
      }
    }
  });
}

export async function limpiarIntentosAcceso(
  correo: string,
  direccionIp: string,
): Promise<void> {
  await baseDeDatos.intentoAcceso.deleteMany({
    where: {
      claveHash: {
        in: [
          crearClave("CUENTA", correo),
          crearClave("IP", direccionIp),
        ],
      },
    },
  });
}
