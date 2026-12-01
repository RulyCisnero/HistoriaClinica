import assert from "node:assert/strict";
import test from "node:test";
import {
  esquemaActualizarConsulta,
  esquemaCrearConsulta,
  esquemaRectificarConsulta,
} from "../src/modulos/consultas/consultas.esquemas.js";

const pacienteId = "00000000-0000-4000-8000-000000000001";

test("crea un borrador con los datos mínimos y diagnósticos vacíos por defecto", () => {
  const resultado = esquemaCrearConsulta.safeParse({ pacienteId });
  assert.equal(resultado.success, true);
  if (resultado.success) assert.deepEqual(resultado.data.diagnosticos, []);
});

test("rechaza pacienteId inválido", () => {
  assert.equal(esquemaCrearConsulta.safeParse({ pacienteId: "123" }).success, false);
});

test("permite varios borradores y tipo de consulta opcional", () => {
  assert.equal(
    esquemaCrearConsulta.safeParse({ pacienteId, tipo: "SEGUIMIENTO" }).success,
    true,
  );
});

test("rechaza campos inesperados en la consulta", () => {
  assert.equal(esquemaCrearConsulta.safeParse({ pacienteId, medicoId: pacienteId }).success, false);
});

test("exige al menos un campo al actualizar un borrador", () => {
  assert.equal(esquemaActualizarConsulta.safeParse({}).success, false);
  assert.equal(esquemaActualizarConsulta.safeParse({ observaciones: "Control" }).success, true);
});

test("valida los diagnósticos", () => {
  assert.equal(
    esquemaCrearConsulta.safeParse({
      pacienteId,
      diagnosticos: [{ descripcion: "Diagnóstico clínico", principal: true }],
    }).success,
    true,
  );
  assert.equal(
    esquemaCrearConsulta.safeParse({
      pacienteId,
      diagnosticos: [{ descripcion: "x" }],
    }).success,
    false,
  );
});

test("una rectificación exige motivo y contenido", () => {
  assert.equal(esquemaRectificarConsulta.safeParse({ motivo: "Corrección" }).success, false);
  assert.equal(
    esquemaRectificarConsulta.safeParse({
      motivo: "Dato consignado incorrectamente",
      contenido: "La aclaración correspondiente",
    }).success,
    true,
  );
});
