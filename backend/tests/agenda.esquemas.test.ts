import assert from "node:assert/strict";
import test from "node:test";
import {
  esquemaCambiarEstadoTurno,
  esquemaConsultarAgenda,
  esquemaCrearAusencia,
  esquemaCrearHorario,
  esquemaCrearTurno,
  esquemaReprogramarTurno,
} from "../src/modulos/agenda/agenda.esquemas.js";

test("acepta un rango horario válido", () => {
  assert.equal(
    esquemaCrearHorario.safeParse({
      diaSemana: "LUNES",
      horaInicio: "08:00",
      horaFin: "12:30",
    }).success,
    true,
  );
});

test("rechaza franjas que no permiten un turno completo de 30 minutos", () => {
  assert.equal(
    esquemaCrearHorario.safeParse({
      diaSemana: "LUNES",
      horaInicio: "09:00",
      horaFin: "09:15",
    }).success,
    false,
  );
});

test("rechaza rangos horarios invertidos", () => {
  assert.equal(
    esquemaCrearHorario.safeParse({
      diaSemana: "LUNES",
      horaInicio: "12:30",
      horaFin: "08:00",
    }).success,
    false,
  );
});

test("rechaza horas fuera de formato", () => {
  assert.equal(
    esquemaCrearHorario.safeParse({
      diaSemana: "LUNES",
      horaInicio: "8:00",
      horaFin: "12:00",
    }).success,
    false,
  );
});

test("requiere fecha de turno con zona horaria explícita", () => {
  const pacienteId = "00000000-0000-4000-8000-000000000001";
  assert.equal(
    esquemaCrearTurno.safeParse({
      pacienteId,
      fechaInicio: "2027-01-04T09:00:00",
    }).success,
    false,
  );
  assert.equal(
    esquemaCrearTurno.safeParse({
      pacienteId,
      fechaInicio: "2027-01-04T09:00:00-03:00",
    }).success,
    true,
  );
});

test("valida el orden de fechas de una ausencia", () => {
  assert.equal(
    esquemaCrearAusencia.safeParse({
      fechaInicio: "2027-01-04T09:00:00-03:00",
      fechaFin: "2027-01-04T08:00:00-03:00",
    }).success,
    false,
  );
});

test("limita el rango consultado de agenda", () => {
  assert.equal(
    esquemaConsultarAgenda.safeParse({
      desde: "2027-01-01",
      hasta: "2027-01-08",
    }).success,
    true,
  );
  assert.equal(
    esquemaConsultarAgenda.safeParse({
      desde: "2027-01-01",
      hasta: "2027-03-01",
    }).success,
    false,
  );
});

test("valida los estados de turno permitidos por el contrato", () => {
  assert.equal(esquemaCambiarEstadoTurno.safeParse({ estado: "CONFIRMADO" }).success, true);
  assert.equal(esquemaCambiarEstadoTurno.safeParse({ estado: "BORRADOR" }).success, false);
});

test("acepta reprogramaciones con zona horaria", () => {
  assert.equal(
    esquemaReprogramarTurno.safeParse({
      fechaInicio: "2027-01-04T10:30:00-03:00",
      motivo: "Cambio solicitado por el paciente",
    }).success,
    true,
  );
});

test("rechaza fechas de agenda inexistentes", () => {
  assert.equal(
    esquemaConsultarAgenda.safeParse({
      desde: "2027-99-99",
      hasta: "2027-12-31",
    }).success,
    false,
  );
});
