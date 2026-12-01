import { DiaSemana, EstadoTurno } from "@prisma/client";
import { z } from "zod";

const esquemaHora = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "La hora debe tener formato HH:mm.");
const esquemaFechaHora = z.string().datetime({ offset: true, message: "La fecha debe incluir zona horaria." });
const esquemaFecha = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).refine((valor) => {
  const fecha = new Date(`${valor}T00:00:00.000Z`);
  return !Number.isNaN(fecha.getTime()) && fecha.toISOString().slice(0, 10) === valor;
}, "La fecha indicada no es válida.");

export const esquemaCrearHorario = z.object({
  diaSemana: z.nativeEnum(DiaSemana),
  horaInicio: esquemaHora,
  horaFin: esquemaHora,
}).strict().refine((datos) => {
  const minutos = (hora: string) => Number(hora.slice(0, 2)) * 60 + Number(hora.slice(3, 5));
  return minutos(datos.horaFin) - minutos(datos.horaInicio) >= 30;
}, {
  message: "La franja debe permitir al menos un turno completo de 30 minutos.",
  path: ["horaFin"],
});

export const esquemaActualizarHorario = z.object({
  horaInicio: esquemaHora.optional(),
  horaFin: esquemaHora.optional(),
  activo: z.boolean().optional(),
}).strict().refine((datos) => Object.keys(datos).length > 0, {
  message: "Ingresá al menos un campo para actualizar.",
});

export const esquemaCrearAusencia = z.object({
  fechaInicio: esquemaFechaHora,
  fechaFin: esquemaFechaHora,
  motivo: z.string().trim().max(500).nullable().optional(),
}).strict().refine((datos) => new Date(datos.fechaFin) > new Date(datos.fechaInicio), {
  message: "La finalización de la ausencia debe ser posterior al inicio.",
  path: ["fechaFin"],
});

export const esquemaCrearTurno = z.object({
  pacienteId: z.string().uuid(),
  fechaInicio: esquemaFechaHora,
  motivo: z.string().trim().max(500).nullable().optional(),
  observaciones: z.string().trim().max(5000).nullable().optional(),
}).strict();

export const esquemaReprogramarTurno = z.object({
  fechaInicio: esquemaFechaHora,
  motivo: z.string().trim().max(500).nullable().optional(),
}).strict();

export const esquemaCambiarEstadoTurno = z.object({
  estado: z.nativeEnum(EstadoTurno),
  motivo: z.string().trim().max(500).nullable().optional(),
}).strict();

export const esquemaConsultarAgenda = z.object({
  desde: esquemaFecha,
  hasta: esquemaFecha,
}).strict().refine((datos) => datos.hasta >= datos.desde, {
  message: "La fecha final no puede ser anterior a la inicial.",
  path: ["hasta"],
}).refine((datos) => {
  const inicio = new Date(`${datos.desde}T00:00:00.000Z`).getTime();
  const fin = new Date(`${datos.hasta}T00:00:00.000Z`).getTime();
  return (fin - inicio) / 86400000 <= 31;
}, "El rango de consulta no puede superar 32 días.");

export const esquemaIdAgenda = z.string().uuid();

export type DatosCrearHorario = z.infer<typeof esquemaCrearHorario>;
export type DatosActualizarHorario = z.infer<typeof esquemaActualizarHorario>;
export type DatosCrearAusencia = z.infer<typeof esquemaCrearAusencia>;
export type DatosCrearTurno = z.infer<typeof esquemaCrearTurno>;
export type DatosReprogramarTurno = z.infer<typeof esquemaReprogramarTurno>;
export type DatosCambiarEstadoTurno = z.infer<typeof esquemaCambiarEstadoTurno>;
export type FiltrosAgenda = z.infer<typeof esquemaConsultarAgenda>;
