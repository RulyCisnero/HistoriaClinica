import { enviarJson, solicitarApi } from "./api";
import type { Appointment, AppointmentStatus } from "../types";

type TurnoApi = {
  id: string;
  pacienteId: string;
  fechaInicio: string;
  fechaFin: string;
  motivo: string | null;
  estado: "PENDIENTE" | "CONFIRMADO" | "ATENDIDO" | "CANCELADO" | "AUSENTE";
  paciente?: { id: string; dni: string; nombre: string; apellido: string; telefono: string | null };
};
type RespuestaAgenda = {
  desde: string;
  hasta: string;
  turnos: TurnoApi[];
  ausencias: unknown[];
  horarios: HorarioApi[];
};
const estadoUi: Record<TurnoApi["estado"], AppointmentStatus> = {
  PENDIENTE: "Pendiente",
  CONFIRMADO: "Confirmado",
  ATENDIDO: "Atendido",
  CANCELADO: "Cancelado",
  AUSENTE: "Ausente",
};
const estadoApi: Record<AppointmentStatus, TurnoApi["estado"]> = {
  Pendiente: "PENDIENTE",
  Confirmado: "CONFIRMADO",
  Atendido: "ATENDIDO",
  Cancelado: "CANCELADO",
  Ausente: "AUSENTE",
};
function fechaLocal(fecha: string) {
  const date = new Date(fecha);
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Argentina/Buenos_Aires", year: "numeric", month: "2-digit", day: "2-digit",
  }).formatToParts(date);
  const values = Object.fromEntries(parts.map(part => [part.type, part.value]));
  return `${values.year}-${values.month}-${values.day}`;
}
function horaLocal(fecha: string) {
  return new Intl.DateTimeFormat("es-AR", {
    timeZone: "America/Argentina/Buenos_Aires", hour: "2-digit", minute: "2-digit", hourCycle: "h23",
  }).format(new Date(fecha));
}
function mapearTurno(turno: TurnoApi): Appointment {
  return {
    id: turno.id,
    patientId: turno.pacienteId,
    date: fechaLocal(turno.fechaInicio),
    time: horaLocal(turno.fechaInicio),
    reason: turno.motivo ?? "",
    status: estadoUi[turno.estado],
  };
}
export async function consultarAgenda(desde: string, hasta: string) {
  const parametros = new URLSearchParams({ desde, hasta });
  const respuesta = await solicitarApi<RespuestaAgenda>(`/agenda/agenda?${parametros.toString()}`);
  return {
    turnos: respuesta.turnos.map(mapearTurno),
    ausencias: respuesta.ausencias,
    horarios: respuesta.horarios.map(mapearHorario),
  };
}
function fechaHoraApi(fecha: string, hora: string) {
  return `${fecha}T${hora}:00-03:00`;
}
export async function crearTurno(datos: { pacienteId: string; fecha: string; hora: string; motivo?: string }) {
  const respuesta = await solicitarApi<{ turno: TurnoApi }>("/agenda/turnos", enviarJson("POST", {
    pacienteId: datos.pacienteId,
    fechaInicio: fechaHoraApi(datos.fecha, datos.hora),
    ...(datos.motivo?.trim() ? { motivo: datos.motivo.trim() } : {}),
  }));
  return mapearTurno(respuesta.turno);
}
export async function cambiarEstadoTurno(turnoId: string, estado: AppointmentStatus, motivo?: string) {
  const respuesta = await solicitarApi<{ turno: TurnoApi }>(
    `/agenda/turnos/${turnoId}/estado`,
    enviarJson("PATCH", { estado: estadoApi[estado], ...(motivo?.trim() ? { motivo: motivo.trim() } : {}) }),
  );
  return mapearTurno(respuesta.turno);
}
export async function reprogramarTurno(turnoId: string, fecha: string, hora: string, motivo?: string) {
  const respuesta = await solicitarApi<{ turno: TurnoApi }>(
    `/agenda/turnos/${turnoId}/reprogramar`,
    enviarJson("PATCH", { fechaInicio: fechaHoraApi(fecha, hora), ...(motivo?.trim() ? { motivo: motivo.trim() } : {}) }),
  );
  return mapearTurno(respuesta.turno);
}

export type DiaSemana = "LUNES" | "MARTES" | "MIERCOLES" | "JUEVES" | "VIERNES" | "SABADO" | "DOMINGO";
export type HorarioMedico = { id: string; diaSemana: DiaSemana; horaInicio: string; horaFin: string; activo: boolean };

type HorarioApi = { id: string; diaSemana: DiaSemana; horaInicio: string; horaFin: string; activo: boolean };
function mapearHorario(horario: HorarioApi): HorarioMedico {
  return {
    ...horario,
    horaInicio: horario.horaInicio.slice(11, 16),
    horaFin: horario.horaFin.slice(11, 16),
  };
}
export async function listarHorarios() {
  const respuesta = await solicitarApi<{ horarios: HorarioApi[] }>("/agenda/horarios");
  return respuesta.horarios.map(mapearHorario);
}
export async function crearHorario(datos: { diaSemana: DiaSemana; horaInicio: string; horaFin: string }) {
  const respuesta = await solicitarApi<{ horario: HorarioApi }>("/agenda/horarios", enviarJson("POST", datos));
  return mapearHorario(respuesta.horario);
}
export async function actualizarHorario(horarioId: string, datos: { activo?: boolean; horaInicio?: string; horaFin?: string }) {
  const respuesta = await solicitarApi<{ horario: HorarioApi }>(
    `/agenda/horarios/${horarioId}`,
    enviarJson("PATCH", datos),
  );
  return mapearHorario(respuesta.horario);
}
export async function crearAusencia(datos: { fechaInicio: string; fechaFin: string; motivo?: string }) {
  return solicitarApi("/agenda/ausencias", enviarJson("POST", datos));
}
