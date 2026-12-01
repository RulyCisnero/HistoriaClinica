import {
  AccionAuditoria,
  AccionHistorialTurno,
  DiaSemana,
  EstadoPaciente,
  EstadoTurno,
  Prisma,
} from "@prisma/client";
import { baseDeDatos } from "../../configuracion/baseDeDatos.js";
import { ErrorAplicacion } from "../../compartido/errores/errorAplicacion.js";
import type {
  DatosActualizarHorario,
  DatosCambiarEstadoTurno,
  DatosCrearAusencia,
  DatosCrearHorario,
  DatosCrearTurno,
  DatosReprogramarTurno,
  FiltrosAgenda,
} from "./agenda.esquemas.js";

const ZONA_HORARIA = "America/Argentina/Buenos_Aires";
const DURACION_TURNO_MINUTOS = 30;
const estadosQueOcupanHorario: EstadoTurno[] = [
  EstadoTurno.PENDIENTE,
  EstadoTurno.CONFIRMADO,
  EstadoTurno.ATENDIDO,
  EstadoTurno.AUSENTE,
];

const diasSemana: Record<string, DiaSemana> = {
  Monday: DiaSemana.LUNES,
  Tuesday: DiaSemana.MARTES,
  Wednesday: DiaSemana.MIERCOLES,
  Thursday: DiaSemana.JUEVES,
  Friday: DiaSemana.VIERNES,
  Saturday: DiaSemana.SABADO,
  Sunday: DiaSemana.DOMINGO,
};

function fechaHora(fecha: string): Date {
  return new Date(fecha);
}

function fechaLocalYHora(fecha: Date) {
  const partes = new Intl.DateTimeFormat("en-GB", {
    timeZone: ZONA_HORARIA,
    weekday: "long",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).formatToParts(fecha);
  const valores = Object.fromEntries(partes.map((parte) => [parte.type, parte.value]));
  return {
    diaSemana: diasSemana[valores.weekday ?? ""],
    hora: `${valores.hour}:${valores.minute}`,
  };
}

function fechaDesdeTexto(fecha: string): Date {
  return new Date(`${fecha}T00:00:00-03:00`);
}

function horaDesdeTexto(hora: string): Date {
  return new Date(`1970-01-01T${hora}:00.000Z`);
}

function horaDesdeBase(fecha: Date): string {
  return `${String(fecha.getUTCHours()).padStart(2, "0")}:${String(fecha.getUTCMinutes()).padStart(2, "0")}`;
}

function errorConflicto(mensaje: string, codigo: string): ErrorAplicacion {
  return new ErrorAplicacion(mensaje, 409, codigo);
}

function manejarConflictoTransaccion(error: unknown): never {
  if (typeof error === "object" && error !== null && "code" in error && error.code === "P2034") {
    throw errorConflicto(
      "La agenda cambió mientras se procesaba la operación. Actualizá la vista e intentá nuevamente.",
      "CONFLICTO_AGENDA",
    );
  }
  throw error;
}

async function exigirPacienteActivo(
  transaccion: Prisma.TransactionClient,
  medicoId: string,
  pacienteId: string,
) {
  const paciente = await transaccion.paciente.findFirst({
    where: { id: pacienteId, medicoId, estado: EstadoPaciente.ACTIVO },
    select: { id: true },
  });
  if (!paciente) {
    throw new ErrorAplicacion("No se encontró un paciente activo en tu registro.", 404, "PACIENTE_NO_ENCONTRADO");
  }
}

async function validarHorarioYAusencia(
  transaccion: Prisma.TransactionClient,
  medicoId: string,
  inicio: Date,
  fin: Date,
) {
  const localInicio = fechaLocalYHora(inicio);
  const localFin = fechaLocalYHora(fin);

  if (!localInicio.diaSemana || localInicio.diaSemana !== localFin.diaSemana || localFin.hora <= localInicio.hora) {
    throw new ErrorAplicacion(
      "El turno debe comenzar y finalizar el mismo día dentro del horario local del profesional.",
      400,
      "HORARIO_TURNO_INVALIDO",
    );
  }

  const horarios = await transaccion.horarioMedico.findMany({
    where: { medicoId, diaSemana: localInicio.diaSemana, activo: true },
  });
  const dentroDeHorario = horarios.some((horario) => {
    const desde = horaDesdeBase(horario.horaInicio);
    const hasta = horaDesdeBase(horario.horaFin);
    return localInicio.hora >= desde && localFin.hora <= hasta;
  });

  if (!dentroDeHorario) {
    throw new ErrorAplicacion(
      "El horario solicitado no está dentro de los horarios de atención configurados.",
      409,
      "FUERA_DE_HORARIO",
    );
  }

  const ausencia = await transaccion.ausenciaMedica.findFirst({
    where: {
      medicoId,
      fechaInicio: { lt: fin },
      fechaFin: { gt: inicio },
    },
    select: { id: true },
  });
  if (ausencia) {
    throw errorConflicto("El profesional tiene una ausencia registrada en ese período.", "PROFESIONAL_AUSENTE");
  }
}

async function validarSinSuperposicion(
  transaccion: Prisma.TransactionClient,
  medicoId: string,
  inicio: Date,
  fin: Date,
  excluirTurnoId?: string,
) {
  const superpuesto = await transaccion.turno.findFirst({
    where: {
      medicoId,
      estado: { in: estadosQueOcupanHorario },
      fechaInicio: { lt: fin },
      fechaFin: { gt: inicio },
      ...(excluirTurnoId ? { id: { not: excluirTurnoId } } : {}),
    },
    select: { id: true },
  });
  if (superpuesto) {
    throw errorConflicto("Ya existe otro turno que ocupa ese horario.", "TURNO_SUPERPUESTO");
  }
}

async function registrarAuditoria(
  transaccion: Prisma.TransactionClient,
  medicoId: string,
  usuarioId: string,
  entidad: string,
  registroId: string | undefined,
  accion: AccionAuditoria,
  datosNuevos: Prisma.InputJsonValue,
) {
  await transaccion.auditoria.create({
    data: {
      medicoId,
      usuarioId,
      entidad,
      ...(registroId ? { registroId } : {}),
      accion,
      datosNuevos,
    },
  });
}

export async function listarHorarios(medicoId: string) {
  return baseDeDatos.horarioMedico.findMany({
    where: { medicoId },
    orderBy: [{ diaSemana: "asc" }, { horaInicio: "asc" }],
  });
}

export async function crearHorario(
  medicoId: string,
  usuarioId: string,
  datos: DatosCrearHorario,
) {
  try {
    return await baseDeDatos.$transaction(async (transaccion) => {
      const existentes = await transaccion.horarioMedico.findMany({
        where: { medicoId, diaSemana: datos.diaSemana, activo: true },
      });
      const solapa = existentes.some((horario) =>
        datos.horaInicio < horaDesdeBase(horario.horaFin) &&
        datos.horaFin > horaDesdeBase(horario.horaInicio),
      );
      if (solapa) {
        throw errorConflicto("El rango se superpone con otro horario activo.", "HORARIO_SUPERPUESTO");
      }

      const horario = await transaccion.horarioMedico.create({
        data: {
          medicoId,
          diaSemana: datos.diaSemana,
          horaInicio: horaDesdeTexto(datos.horaInicio),
          horaFin: horaDesdeTexto(datos.horaFin),
        },
      });
      await registrarAuditoria(transaccion, medicoId, usuarioId, "HORARIO_MEDICO", horario.id, AccionAuditoria.CREAR, {
        diaSemana: horario.diaSemana,
        horaInicio: datos.horaInicio,
        horaFin: datos.horaFin,
      });
      return horario;
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  } catch (error) {
    manejarConflictoTransaccion(error);
  }
}

export async function actualizarHorario(
  medicoId: string,
  usuarioId: string,
  horarioId: string,
  datos: DatosActualizarHorario,
) {
  try {
    return await baseDeDatos.$transaction(async (transaccion) => {
      const anterior = await transaccion.horarioMedico.findFirst({
        where: { id: horarioId, medicoId },
      });
      if (!anterior) throw new ErrorAplicacion("No se encontró el horario solicitado.", 404, "HORARIO_NO_ENCONTRADO");

      const inicio = datos.horaInicio ?? horaDesdeBase(anterior.horaInicio);
      const fin = datos.horaFin ?? horaDesdeBase(anterior.horaFin);
      if (inicio >= fin) {
        throw new ErrorAplicacion("La hora de finalización debe ser posterior al inicio.", 400, "RANGO_HORARIO_INVALIDO");
      }

      const activo = datos.activo ?? anterior.activo;
      if (activo) {
        const existentes = await transaccion.horarioMedico.findMany({
          where: { medicoId, diaSemana: anterior.diaSemana, activo: true, id: { not: horarioId } },
        });
        if (existentes.some((horario) =>
          inicio < horaDesdeBase(horario.horaFin) && fin > horaDesdeBase(horario.horaInicio),
        )) {
          throw errorConflicto("El rango se superpone con otro horario activo.", "HORARIO_SUPERPUESTO");
        }
      }

      const otrosHorarios = await transaccion.horarioMedico.findMany({
        where: { medicoId, diaSemana: anterior.diaSemana, activo: true, id: { not: horarioId } },
      });
      const rangosResultantes = [
        ...otrosHorarios.map((horario) => ({
          desde: horaDesdeBase(horario.horaInicio),
          hasta: horaDesdeBase(horario.horaFin),
        })),
        ...(activo ? [{ desde: inicio, hasta: fin }] : []),
      ];
      const turnosFuturos = await transaccion.turno.findMany({
        where: {
          medicoId,
          estado: { in: [EstadoTurno.PENDIENTE, EstadoTurno.CONFIRMADO] },
          fechaInicio: { gt: new Date() },
        },
        select: { fechaInicio: true, fechaFin: true },
      });
      const dejaTurnosFueraDeHorario = turnosFuturos.some((turno) => {
        const localInicio = fechaLocalYHora(turno.fechaInicio);
        if (localInicio.diaSemana !== anterior.diaSemana) return false;
        const localFin = fechaLocalYHora(turno.fechaFin);
        return !rangosResultantes.some((rango) =>
          localInicio.hora >= rango.desde &&
          localFin.hora <= rango.hasta &&
          localInicio.diaSemana === localFin.diaSemana,
        );
      });
      if (dejaTurnosFueraDeHorario) {
        throw errorConflicto(
          "El cambio dejaría turnos pendientes o confirmados fuera del horario de atención. Reprogramalos o cancelalos primero.",
          "HORARIO_CON_TURNOS_FUTUROS",
        );
      }

      const actualizado = await transaccion.horarioMedico.update({
        where: { id: horarioId },
        data: {
          ...(datos.horaInicio ? { horaInicio: horaDesdeTexto(datos.horaInicio) } : {}),
          ...(datos.horaFin ? { horaFin: horaDesdeTexto(datos.horaFin) } : {}),
          ...(datos.activo !== undefined ? { activo: datos.activo } : {}),
        },
      });
      await registrarAuditoria(transaccion, medicoId, usuarioId, "HORARIO_MEDICO", horarioId, AccionAuditoria.ACTUALIZAR, {
        camposModificados: Object.keys(datos),
      });
      return actualizado;
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  } catch (error) {
    manejarConflictoTransaccion(error);
  }
}

export async function crearAusencia(
  medicoId: string,
  usuarioId: string,
  datos: DatosCrearAusencia,
) {
  const inicio = fechaHora(datos.fechaInicio);
  const fin = fechaHora(datos.fechaFin);

  try {
    return await baseDeDatos.$transaction(async (transaccion) => {
      const [turnos, ausenciaExistente] = await Promise.all([
        transaccion.turno.findMany({
          where: {
            medicoId,
            estado: { in: estadosQueOcupanHorario },
            fechaInicio: { lt: fin },
            fechaFin: { gt: inicio },
          },
          select: { id: true },
          take: 1,
        }),
        transaccion.ausenciaMedica.findFirst({
          where: {
            medicoId,
            fechaInicio: { lt: fin },
            fechaFin: { gt: inicio },
          },
          select: { id: true },
        }),
      ]);
      if (ausenciaExistente) {
        throw errorConflicto("El período se superpone con otra ausencia registrada.", "AUSENCIA_SUPERPUESTA");
      }
      if (turnos.length > 0) {
        throw errorConflicto(
          "Hay turnos que ocupan ese período. Reprogramalos o cancelalos antes de registrar la ausencia.",
          "TURNOS_EN_AUSENCIA",
        );
      }

      const ausencia = await transaccion.ausenciaMedica.create({
        data: {
          medicoId,
          fechaInicio: inicio,
          fechaFin: fin,
          ...(datos.motivo !== undefined ? { motivo: datos.motivo } : {}),
        },
      });
      await registrarAuditoria(transaccion, medicoId, usuarioId, "AUSENCIA_MEDICA", ausencia.id, AccionAuditoria.CREAR, {
        fechaInicio: datos.fechaInicio,
        fechaFin: datos.fechaFin,
      });
      return ausencia;
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  } catch (error) {
    manejarConflictoTransaccion(error);
  }
}

export async function crearTurno(
  medicoId: string,
  usuarioId: string,
  datos: DatosCrearTurno,
) {
  const inicio = fechaHora(datos.fechaInicio);
  const fin = new Date(inicio.getTime() + DURACION_TURNO_MINUTOS * 60_000);
  if (inicio <= new Date()) {
    throw new ErrorAplicacion("No se pueden reservar turnos en el pasado.", 400, "TURNO_EN_EL_PASADO");
  }

  try {
    return await baseDeDatos.$transaction(async (transaccion) => {
      await exigirPacienteActivo(transaccion, medicoId, datos.pacienteId);
      await validarHorarioYAusencia(transaccion, medicoId, inicio, fin);
      await validarSinSuperposicion(transaccion, medicoId, inicio, fin);

      const turno = await transaccion.turno.create({
        data: {
          medicoId,
          pacienteId: datos.pacienteId,
          fechaInicio: inicio,
          fechaFin: fin,
          ...(datos.motivo !== undefined ? { motivo: datos.motivo } : {}),
          ...(datos.observaciones !== undefined ? { observaciones: datos.observaciones } : {}),
          estado: EstadoTurno.PENDIENTE,
        },
      });
      await transaccion.historialTurno.create({
        data: {
          medicoId,
          turnoId: turno.id,
          usuarioId,
          accion: AccionHistorialTurno.CREACION,
          fechaInicioNueva: inicio,
          fechaFinNueva: fin,
          estadoNuevo: EstadoTurno.PENDIENTE,
        },
      });
      await registrarAuditoria(transaccion, medicoId, usuarioId, "TURNO", turno.id, AccionAuditoria.CREAR, {
        pacienteId: datos.pacienteId,
        fechaInicio: inicio.toISOString(),
        fechaFin: fin.toISOString(),
      });
      return turno;
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  } catch (error) {
    manejarConflictoTransaccion(error);
  }
}

export async function reprogramarTurno(
  medicoId: string,
  usuarioId: string,
  turnoId: string,
  datos: DatosReprogramarTurno,
) {
  const inicio = fechaHora(datos.fechaInicio);
  const fin = new Date(inicio.getTime() + DURACION_TURNO_MINUTOS * 60_000);
  if (inicio <= new Date()) {
    throw new ErrorAplicacion("No se pueden reprogramar turnos al pasado.", 400, "TURNO_EN_EL_PASADO");
  }

  try {
    return await baseDeDatos.$transaction(async (transaccion) => {
      const anterior = await transaccion.turno.findFirst({ where: { id: turnoId, medicoId } });
      if (!anterior) throw new ErrorAplicacion("No se encontró el turno solicitado.", 404, "TURNO_NO_ENCONTRADO");
      if (!([EstadoTurno.PENDIENTE, EstadoTurno.CONFIRMADO] as EstadoTurno[]).includes(anterior.estado)) {
        throw new ErrorAplicacion("Solo se pueden reprogramar turnos pendientes o confirmados.", 409, "TURNO_NO_REPROGRAMABLE");
      }

      await exigirPacienteActivo(transaccion, medicoId, anterior.pacienteId);
      await validarHorarioYAusencia(transaccion, medicoId, inicio, fin);
      await validarSinSuperposicion(transaccion, medicoId, inicio, fin, turnoId);

      const actualizado = await transaccion.turno.update({
        where: { id: turnoId },
        data: {
          fechaInicio: inicio,
          fechaFin: fin,
          ...(datos.motivo !== undefined ? { motivo: datos.motivo } : {}),
        },
      });
      await transaccion.historialTurno.create({
        data: {
          medicoId,
          turnoId,
          usuarioId,
          accion: AccionHistorialTurno.REPROGRAMACION,
          fechaInicioAnterior: anterior.fechaInicio,
          fechaFinAnterior: anterior.fechaFin,
          fechaInicioNueva: inicio,
          fechaFinNueva: fin,
          estadoAnterior: anterior.estado,
          estadoNuevo: actualizado.estado,
          ...(datos.motivo ? { motivo: datos.motivo } : {}),
        },
      });
      await registrarAuditoria(transaccion, medicoId, usuarioId, "TURNO", turnoId, AccionAuditoria.ACTUALIZAR, {
        operacion: "reprogramacion",
      });
      return actualizado;
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  } catch (error) {
    manejarConflictoTransaccion(error);
  }
}

export async function cambiarEstadoTurno(
  medicoId: string,
  usuarioId: string,
  turnoId: string,
  datos: DatosCambiarEstadoTurno,
) {
  try {
    return await baseDeDatos.$transaction(async (transaccion) => {
      const anterior = await transaccion.turno.findFirst({ where: { id: turnoId, medicoId } });
      if (!anterior) throw new ErrorAplicacion("No se encontró el turno solicitado.", 404, "TURNO_NO_ENCONTRADO");
      if (anterior.estado === datos.estado) {
        throw new ErrorAplicacion("El turno ya tiene ese estado.", 409, "ESTADO_TURNO_SIN_CAMBIOS");
      }

      const transiciones: Record<EstadoTurno, EstadoTurno[]> = {
        [EstadoTurno.PENDIENTE]: [EstadoTurno.CONFIRMADO, EstadoTurno.ATENDIDO, EstadoTurno.CANCELADO, EstadoTurno.AUSENTE],
        [EstadoTurno.CONFIRMADO]: [EstadoTurno.ATENDIDO, EstadoTurno.CANCELADO, EstadoTurno.AUSENTE],
        [EstadoTurno.ATENDIDO]: [],
        [EstadoTurno.CANCELADO]: [],
        [EstadoTurno.AUSENTE]: [],
      };
      if (!transiciones[anterior.estado].includes(datos.estado)) {
        throw new ErrorAplicacion("La transición de estado solicitada no está permitida.", 409, "TRANSICION_TURNO_INVALIDA");
      }
      if (
        ([EstadoTurno.ATENDIDO, EstadoTurno.AUSENTE] as EstadoTurno[]).includes(datos.estado) &&
        anterior.fechaInicio > new Date()
      ) {
        throw new ErrorAplicacion(
          "No se puede marcar como atendido o ausente un turno que todavía no comenzó.",
          409,
          "TURNO_FUTURO",
        );
      }

      const actualizado = await transaccion.turno.update({
        where: { id: turnoId },
        data: { estado: datos.estado },
      });
      await transaccion.historialTurno.create({
        data: {
          medicoId,
          turnoId,
          usuarioId,
          accion: AccionHistorialTurno.CAMBIO_ESTADO,
          estadoAnterior: anterior.estado,
          estadoNuevo: actualizado.estado,
          fechaInicioAnterior: anterior.fechaInicio,
          fechaFinAnterior: anterior.fechaFin,
          fechaInicioNueva: actualizado.fechaInicio,
          fechaFinNueva: actualizado.fechaFin,
          ...(datos.motivo ? { motivo: datos.motivo } : {}),
        },
      });
      await registrarAuditoria(
        transaccion,
        medicoId,
        usuarioId,
        "TURNO",
        turnoId,
        AccionAuditoria.ACTUALIZAR,
        { estadoAnterior: anterior.estado, estadoNuevo: actualizado.estado },
      );
      return actualizado;
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  } catch (error) {
    manejarConflictoTransaccion(error);
  }
}

export async function consultarAgenda(
  medicoId: string,
  usuarioId: string,
  filtros: FiltrosAgenda,
) {
  const desde = fechaDesdeTexto(filtros.desde);
  const hasta = new Date(fechaDesdeTexto(filtros.hasta).getTime() + 86400000);

  return baseDeDatos.$transaction(async (transaccion) => {
    const [turnos, ausencias, horarios] = await Promise.all([
      transaccion.turno.findMany({
        where: { medicoId, fechaInicio: { gte: desde, lt: hasta } },
        include: {
          paciente: {
            select: { id: true, dni: true, nombre: true, apellido: true, telefono: true },
          },
        },
        orderBy: { fechaInicio: "asc" },
      }),
      transaccion.ausenciaMedica.findMany({
        where: { medicoId, fechaInicio: { lt: hasta }, fechaFin: { gt: desde } },
        orderBy: { fechaInicio: "asc" },
      }),
      transaccion.horarioMedico.findMany({
        where: { medicoId, activo: true },
        orderBy: [{ diaSemana: "asc" }, { horaInicio: "asc" }],
      }),
    ]);

    await registrarAuditoria(
      transaccion,
      medicoId,
      usuarioId,
      "AGENDA",
      undefined,
      AccionAuditoria.CONSULTAR,
      { desde: filtros.desde, hasta: filtros.hasta, cantidadTurnos: turnos.length },
    );

    return { desde: filtros.desde, hasta: filtros.hasta, turnos, ausencias, horarios };
  });
}

export async function obtenerHistorialTurno(
  medicoId: string,
  usuarioId: string,
  turnoId: string,
) {
  return baseDeDatos.$transaction(async (transaccion) => {
    const turno = await transaccion.turno.findFirst({
      where: { id: turnoId, medicoId },
      select: { id: true },
    });
    if (!turno) {
      throw new ErrorAplicacion("No se encontró el turno solicitado.", 404, "TURNO_NO_ENCONTRADO");
    }

    const historial = await transaccion.historialTurno.findMany({
      where: { turnoId, medicoId },
      orderBy: { creadoEn: "desc" },
    });

    await registrarAuditoria(
      transaccion,
      medicoId,
      usuarioId,
      "HISTORIAL_TURNO",
      turnoId,
      AccionAuditoria.CONSULTAR,
      { cantidadEventos: historial.length },
    );

    return historial;
  });
}
