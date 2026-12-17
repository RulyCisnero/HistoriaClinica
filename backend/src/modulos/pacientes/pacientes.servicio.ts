import {
  AccionAuditoria,
  Prisma,
} from "@prisma/client";
import { baseDeDatos } from "../../configuracion/baseDeDatos.js";
import { ErrorAplicacion } from "../../compartido/errores/errorAplicacion.js";
import { normalizarDniBusqueda } from "./pacientes.normalizacion.js";
import type {
  DatosActualizarAntecedente,
  DatosActualizarPaciente,
  DatosCrearAntecedente,
  DatosCrearCobertura,
  DatosCrearPaciente,
  FiltrosPacientes,
} from "./pacientes.esquemas.js";

function fechaDesdeTexto(fecha: string | null): Date | null {
  if (fecha === null) return null;
  return new Date(`${fecha}T00:00:00.000Z`);
}

function esDuplicado(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === "P2002"
  );
}

function errorPacienteNoEncontrado(): ErrorAplicacion {
  return new ErrorAplicacion("No se encontró el paciente solicitado.", 404, "PACIENTE_NO_ENCONTRADO");
}

async function exigirPaciente(medicoId: string, pacienteId: string) {
  const paciente = await baseDeDatos.paciente.findFirst({
    where: { id: pacienteId, medicoId },
    select: { id: true, dni: true, nombre: true, apellido: true, estado: true },
  });
  if (!paciente) throw errorPacienteNoEncontrado();
  return paciente;
}

export async function listarPacientes(
  medicoId: string,
  usuarioId: string,
  filtros: FiltrosPacientes,
) {
  const termino = filtros.q?.trim();
  const dni = termino ? normalizarDniBusqueda(termino) : "";
  const where: Prisma.PacienteWhereInput = {
    medicoId,
    ...(filtros.estado ? { estado: filtros.estado } : {}),
    ...(termino
      ? {
          OR: [
            { dni: { contains: dni } },
            { nombre: { contains: termino, mode: "insensitive" } },
            { apellido: { contains: termino, mode: "insensitive" } },
          ],
        }
      : {}),
  };

  return baseDeDatos.$transaction(async (transaccion) => {
    const [pacientes, total] = await Promise.all([
      transaccion.paciente.findMany({
        where,
        select: {
          id: true,
          dni: true,
          nombre: true,
          apellido: true,
          fechaNacimiento: true,
          telefono: true,
          email: true,
          estado: true,
          creadoEn: true,
          actualizadoEn: true,
        },
        orderBy: [{ apellido: "asc" }, { nombre: "asc" }],
        skip: (filtros.pagina - 1) * filtros.limite,
        take: filtros.limite,
      }),
      transaccion.paciente.count({ where }),
    ]);

    await transaccion.auditoria.create({
      data: {
        medicoId,
        usuarioId,
        entidad: "PACIENTE",
        accion: AccionAuditoria.CONSULTAR,
        datosNuevos: {
          operacion: "listado_pacientes",
          pagina: filtros.pagina,
          cantidadResultados: pacientes.length,
        },
      },
    });

    return {
      datos: pacientes,
      paginacion: {
        pagina: filtros.pagina,
        limite: filtros.limite,
        total,
        paginas: Math.ceil(total / filtros.limite),
      },
    };
  });
}

export async function obtenerPaciente(
  medicoId: string,
  pacienteId: string,
  usuarioId: string,
) {
  return baseDeDatos.$transaction(async (transaccion) => {
    const paciente = await transaccion.paciente.findFirst({
      where: { id: pacienteId, medicoId },
      include: {
        antecedentes: { orderBy: [{ activo: "desc" }, { creadoEn: "desc" }] },
        coberturas: { orderBy: [{ vigenteDesde: "desc" }, { creadoEn: "desc" }] },
      },
    });
    if (!paciente) throw errorPacienteNoEncontrado();

    await transaccion.auditoria.create({
      data: {
        medicoId,
        usuarioId,
        entidad: "PACIENTE",
        registroId: pacienteId,
        accion: AccionAuditoria.CONSULTAR,
        datosNuevos: { seccion: "ficha_paciente" },
      },
    });

    return paciente;
  });
}

export async function crearPaciente(medicoId: string, datos: DatosCrearPaciente, usuarioId: string) {
  try {
    return await baseDeDatos.$transaction(async (transaccion) => {
      const paciente = await transaccion.paciente.create({
        data: {
          medicoId,
          dni: datos.dni,
          nombre: datos.nombre,
          apellido: datos.apellido,
          ...(datos.fechaNacimiento !== undefined
            ? { fechaNacimiento: fechaDesdeTexto(datos.fechaNacimiento) }
            : {}),
          ...(datos.telefono !== undefined ? { telefono: datos.telefono } : {}),
          ...(datos.email !== undefined ? { email: datos.email } : {}),
        },
      });

      await transaccion.auditoria.create({
        data: {
          medicoId,
          usuarioId,
          entidad: "PACIENTE",
          registroId: paciente.id,
          accion: AccionAuditoria.CREAR,
          datosNuevos: { campos: ["dni", "nombre", "apellido"] },
        },
      });
      return paciente;
    });
  } catch (error) {
    if (esDuplicado(error)) {
      throw new ErrorAplicacion(
        "Ya existe un paciente con ese DNI en tu registro.",
        409,
        "DNI_PACIENTE_DUPLICADO",
      );
    }
    throw error;
  }
}

export async function actualizarPaciente(
  medicoId: string,
  pacienteId: string,
  datos: DatosActualizarPaciente,
  usuarioId: string,
) {
  const anterior = await exigirPaciente(medicoId, pacienteId);
  const cambios: Prisma.PacienteUpdateInput = {
    ...(datos.nombre !== undefined ? { nombre: datos.nombre } : {}),
    ...(datos.apellido !== undefined ? { apellido: datos.apellido } : {}),
    ...(datos.fechaNacimiento !== undefined
      ? { fechaNacimiento: fechaDesdeTexto(datos.fechaNacimiento) }
      : {}),
    ...(datos.telefono !== undefined ? { telefono: datos.telefono } : {}),
    ...(datos.email !== undefined ? { email: datos.email } : {}),
    ...(datos.estado !== undefined ? { estado: datos.estado } : {}),
  };

  return baseDeDatos.$transaction(async (transaccion) => {
    const paciente = await transaccion.paciente.update({
      where: { id: pacienteId, medicoId },
      data: cambios,
    });
    await transaccion.auditoria.create({
      data: {
        medicoId,
        usuarioId,
        entidad: "PACIENTE",
        registroId: pacienteId,
        accion: AccionAuditoria.ACTUALIZAR,
        datosAnteriores: { estado: anterior.estado },
        datosNuevos: { camposModificados: Object.keys(datos), estado: paciente.estado },
      },
    });
    return paciente;
  });
}

export async function crearAntecedente(
  medicoId: string,
  pacienteId: string,
  datos: DatosCrearAntecedente,
  usuarioId: string,
) {
  await exigirPaciente(medicoId, pacienteId);
  return baseDeDatos.$transaction(async (transaccion) => {
    const antecedente = await transaccion.antecedente.create({
      data: {
        medicoId,
        pacienteId,
        categoria: datos.categoria,
        descripcion: datos.descripcion,
        ...(datos.fechaInicio !== undefined
          ? { fechaInicio: fechaDesdeTexto(datos.fechaInicio) }
          : {}),
        ...(datos.fechaFin !== undefined
          ? { fechaFin: fechaDesdeTexto(datos.fechaFin) }
          : {}),
      },
    });
    await transaccion.auditoria.create({
      data: {
        medicoId,
        usuarioId,
        entidad: "ANTECEDENTE",
        registroId: antecedente.id,
        accion: AccionAuditoria.CREAR,
        datosNuevos: { pacienteId, categoria: antecedente.categoria },
      },
    });
    return antecedente;
  });
}

export async function actualizarAntecedente(
  medicoId: string,
  pacienteId: string,
  antecedenteId: string,
  datos: DatosActualizarAntecedente,
  usuarioId: string,
) {
  await exigirPaciente(medicoId, pacienteId);
  const anterior = await baseDeDatos.antecedente.findFirst({
    where: { id: antecedenteId, pacienteId, medicoId },
  });
  if (!anterior) {
    throw new ErrorAplicacion("No se encontró el antecedente solicitado.", 404, "ANTECEDENTE_NO_ENCONTRADO");
  }

  const cambios: Prisma.AntecedenteUpdateInput = {
    ...(datos.categoria !== undefined ? { categoria: datos.categoria } : {}),
    ...(datos.descripcion !== undefined ? { descripcion: datos.descripcion } : {}),
    ...(datos.fechaInicio !== undefined
      ? { fechaInicio: fechaDesdeTexto(datos.fechaInicio) }
      : {}),
    ...(datos.fechaFin !== undefined
      ? { fechaFin: fechaDesdeTexto(datos.fechaFin) }
      : {}),
    ...(datos.activo !== undefined ? { activo: datos.activo } : {}),
  };

  return baseDeDatos.$transaction(async (transaccion) => {
    const resultadoActualizacion = await transaccion.antecedente.updateMany({
      where: { id: antecedenteId, pacienteId, medicoId },
      data: cambios,
    });
    if (resultadoActualizacion.count !== 1) {
      throw new ErrorAplicacion(
        "El antecedente dejó de pertenecer al paciente o fue modificado. Actualizá la ficha e intentá nuevamente.",
        409,
        "ANTECEDENTE_MODIFICADO",
      );
    }
    const antecedente = await transaccion.antecedente.findFirstOrThrow({
      where: { id: antecedenteId, pacienteId, medicoId },
    });
    await transaccion.auditoria.create({
      data: {
        medicoId,
        usuarioId,
        entidad: "ANTECEDENTE",
        registroId: antecedenteId,
        accion: AccionAuditoria.ACTUALIZAR,
        datosAnteriores: { categoria: anterior.categoria, activo: anterior.activo },
        datosNuevos: { categoria: antecedente.categoria, activo: antecedente.activo },
      },
    });
    return antecedente;
  });
}

export async function crearCobertura(
  medicoId: string,
  pacienteId: string,
  datos: DatosCrearCobertura,
  usuarioId: string,
) {
  await exigirPaciente(medicoId, pacienteId);

  try {
    return await baseDeDatos.$transaction(async (transaccion) => {
      const coberturaActiva = await transaccion.coberturaMedica.findFirst({
        where: { medicoId, pacienteId, activa: true },
        select: { id: true },
      });

      if (coberturaActiva) {
        throw new ErrorAplicacion(
          "El paciente ya tiene una cobertura activa. Finalizala antes de registrar otra.",
          409,
          "COBERTURA_ACTIVA_EXISTENTE",
        );
      }

      const cobertura = await transaccion.coberturaMedica.create({
        data: {
          medicoId,
          pacienteId,
          prestador: datos.prestador,
          ...(datos.plan !== undefined ? { plan: datos.plan } : {}),
          ...(datos.numeroAfiliado !== undefined ? { numeroAfiliado: datos.numeroAfiliado } : {}),
          vigenteDesde: fechaDesdeTexto(datos.vigenteDesde)!,
        },
      });

      await transaccion.auditoria.create({
        data: {
          medicoId,
          usuarioId,
          entidad: "COBERTURA_MEDICA",
          registroId: cobertura.id,
          accion: AccionAuditoria.CREAR,
          datosNuevos: {
            pacienteId,
            prestador: cobertura.prestador,
            vigenteDesde: datos.vigenteDesde,
          },
        },
      });

      return cobertura;
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  } catch (error) {
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === "P2034"
    ) {
      throw new ErrorAplicacion(
        "La cobertura del paciente cambió mientras se procesaba la operación. Volvé a intentarlo.",
        409,
        "CONFLICTO_COBERTURA",
      );
    }
    throw error;
  }
}

export async function finalizarCobertura(
  medicoId: string,
  pacienteId: string,
  coberturaId: string,
  vigenteHastaTexto: string,
  usuarioId: string,
) {
  await exigirPaciente(medicoId, pacienteId);
  const vigenteHasta = fechaDesdeTexto(vigenteHastaTexto)!;

  try {
    return await baseDeDatos.$transaction(async (transaccion) => {
      const cobertura = await transaccion.coberturaMedica.findFirst({
        where: { id: coberturaId, pacienteId, medicoId, activa: true },
      });

      if (!cobertura) {
        throw new ErrorAplicacion(
          "No se encontró una cobertura activa para finalizar.",
          404,
          "COBERTURA_NO_ENCONTRADA",
        );
      }

      if (vigenteHasta < cobertura.vigenteDesde) {
        throw new ErrorAplicacion(
          "La fecha de finalización no puede ser anterior al inicio de vigencia.",
          400,
          "FECHA_COBERTURA_INVALIDA",
        );
      }

      const resultado = await transaccion.coberturaMedica.updateMany({
        where: { id: coberturaId, pacienteId, medicoId, activa: true },
        data: { activa: false, vigenteHasta },
      });

      if (resultado.count !== 1) {
        throw new ErrorAplicacion(
          "La cobertura ya fue modificada. Actualizá la ficha e intentá nuevamente.",
          409,
          "COBERTURA_MODIFICADA",
        );
      }

      await transaccion.auditoria.create({
        data: {
          medicoId,
          usuarioId,
          entidad: "COBERTURA_MEDICA",
          registroId: coberturaId,
          accion: AccionAuditoria.ACTUALIZAR,
          datosAnteriores: { activa: true },
          datosNuevos: { activa: false, vigenteHasta: vigenteHastaTexto },
        },
      });

      return transaccion.coberturaMedica.findUniqueOrThrow({
        where: { id: coberturaId },
      });
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  } catch (error) {
    if (
      typeof error === "object" &&
      error !== null &&
      "code" in error &&
      error.code === "P2034"
    ) {
      throw new ErrorAplicacion(
        "La cobertura cambió mientras se procesaba la operación. Volvé a intentarlo.",
        409,
        "CONFLICTO_COBERTURA",
      );
    }
    throw error;
  }
}
