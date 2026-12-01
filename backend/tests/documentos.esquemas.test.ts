import assert from "node:assert/strict";
import test from "node:test";
import {
  esquemaListarDocumentos,
  esquemaSubirDocumento,
} from "../src/modulos/documentos/documentos.esquemas.js";

const pacienteId = "00000000-0000-4000-8000-000000000001";

test("acepta metadatos de un documento PDF", () => {
  assert.equal(
    esquemaSubirDocumento.safeParse({ categoria: "LABORATORIO" }).success,
    true,
  );
});

test("rechaza categorías inexistentes", () => {
  assert.equal(esquemaSubirDocumento.safeParse({ categoria: "FOTO" }).success, false);
});

test("valida consulta asociada", () => {
  assert.equal(
    esquemaSubirDocumento.safeParse({
      categoria: "INFORME_MEDICO",
      consultaId: pacienteId,
    }).success,
    true,
  );
  assert.equal(
    esquemaSubirDocumento.safeParse({
      categoria: "INFORME_MEDICO",
      consultaId: "no-es-uuid",
    }).success,
    false,
  );
});

test("rechaza propiedades no contempladas", () => {
  assert.equal(
    esquemaSubirDocumento.safeParse({ categoria: "OTRO", medicoId: pacienteId }).success,
    false,
  );
});

test("permite filtrar documentos por consulta", () => {
  assert.equal(esquemaListarDocumentos.safeParse({ consultaId: pacienteId }).success, true);
  assert.equal(esquemaListarDocumentos.safeParse({ consultaId: "x" }).success, false);
});
