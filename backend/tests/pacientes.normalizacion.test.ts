import assert from "node:assert/strict";
import test from "node:test";
import { normalizarDniBusqueda } from "../src/modulos/pacientes/pacientes.normalizacion.js";

test("normaliza DNI con puntos, espacios y guiones", () => {
  assert.equal(normalizarDniBusqueda("20.123.456"), "20123456");
  assert.equal(normalizarDniBusqueda("20 123 456"), "20123456");
  assert.equal(normalizarDniBusqueda("20-123-456"), "20123456");
});

test("no elimina letras de un término de búsqueda", () => {
  assert.equal(normalizarDniBusqueda("Sánchez"), "Sánchez");
});
