import assert from "node:assert/strict";
import test from "node:test";
import {
  esquemaActualizarAntecedente,
  esquemaActualizarPaciente,
  esquemaCrearAntecedente,
  esquemaCrearPaciente,
  esquemaListarPacientes,
} from "../src/modulos/pacientes/pacientes.esquemas.js";

test("normaliza el DNI y el correo al crear un paciente", () => {
  const resultado = esquemaCrearPaciente.safeParse({
    dni: "20.123.456",
    nombre: "  Ana ",
    apellido: " Pérez ",
    email: " ANA@EJEMPLO.COM ",
  });

  assert.equal(resultado.success, true);
  if (!resultado.success) return;

  assert.equal(resultado.data.dni, "20123456");
  assert.equal(resultado.data.nombre, "Ana");
  assert.equal(resultado.data.apellido, "Pérez");
  assert.equal(resultado.data.email, "ana@ejemplo.com");
});

test("rechaza propiedades que permitirían intentar asignar otro médico", () => {
  const resultado = esquemaCrearPaciente.safeParse({
    dni: "20123456",
    nombre: "Ana",
    apellido: "Pérez",
    medicoId: "00000000-0000-4000-8000-000000000001",
  });

  assert.equal(resultado.success, false);
});

test("rechaza DNI con letras o longitud inválida", () => {
  assert.equal(
    esquemaCrearPaciente.safeParse({
      dni: "ABC123",
      nombre: "Ana",
      apellido: "Pérez",
    }).success,
    false,
  );
});

test("rechaza fechas de nacimiento futuras", () => {
  assert.equal(
    esquemaCrearPaciente.safeParse({
      dni: "20123456",
      nombre: "Ana",
      apellido: "Pérez",
      fechaNacimiento: "2999-01-01",
    }).success,
    false,
  );
});

test("no permite una actualización vacía", () => {
  assert.equal(esquemaActualizarPaciente.safeParse({}).success, false);
});

test("valida el orden de fechas de un antecedente", () => {
  assert.equal(
    esquemaCrearAntecedente.safeParse({
      categoria: "PERSONAL",
      descripcion: "Antecedente de prueba",
      fechaInicio: "2025-05-10",
      fechaFin: "2025-05-01",
    }).success,
    false,
  );
});

test("aplica paginación predeterminada y limita el tamaño de página", () => {
  const resultado = esquemaListarPacientes.safeParse({});
  assert.equal(resultado.success, true);
  if (!resultado.success) return;

  assert.equal(resultado.data.pagina, 1);
  assert.equal(resultado.data.limite, 20);

  assert.equal(esquemaListarPacientes.safeParse({ limite: 500 }).success, false);
});

test("permite inactivar un antecedente sin borrar su contenido", () => {
  const resultado = esquemaActualizarAntecedente.safeParse({ activo: false });
  assert.equal(resultado.success, true);
  if (!resultado.success) return;
  assert.equal(resultado.data.activo, false);
});

test("rechaza fechas de calendario inexistentes", () => {
  assert.equal(
    esquemaCrearAntecedente.safeParse({
      categoria: "PERSONAL",
      descripcion: "Antecedente de prueba",
      fechaInicio: "2025-02-31",
    }).success,
    false,
  );
});
