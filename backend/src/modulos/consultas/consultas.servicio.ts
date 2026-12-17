import {
  AccionAuditoria,
  EstadoConsulta,
  EstadoTurno,
  Prisma,
  TipoConsulta,
} from "@prisma/client";
import { baseDeDatos } from "../../configuracion/baseDeDatos.js";
import { ErrorAplicacion } from "../../compartido/errores/errorAplicacion.js";
import type {
  DatosActualizarConsulta,
  DatosCrearConsulta,
  DatosRectificarConsulta,
} from "./consultas.esquemas.js";

function convertirDatosJson(datos: Record<string, unknown> | undefined): Prisma.InputJsonValue {
  return JSON.parse(JSON.stringify(datos ?? {})) as Prisma.InputJsonValue;
}

function errorConsultaNoEncontrada(): ErrorAplicacion {
  return new ErrorAplicacion("No se encontró la consulta solicitada.", 404, "CONSULTA_NO_ENCONTRADA");
}

async function guardarDatosEspecialidad(
  transaccion: Prisma.TransactionClient,
  medicoId: string,
  consultaId: string,
  especialidad: string,
  datos: Record<string, unknown> | undefined,
) {
  if (datos === undefined) return;
  const datosJson = convertirDatosJson(datos);
  if (especialidad === "UROLOGIA") {
    await transaccion.consultaUrologia.upsert({
      where: { consultaId_medicoId: { consultaId, medicoId } },
      create: { consultaId, medicoId, datos: datosJson },
      update: { datos: datosJson },
    });
    return;
  }
  if (especialidad === "REUMATOLOGIA") {
    await transaccion.consultaReumatologia.upsert({
      where: { consultaId_medicoId: { consultaId, medicoId } },
      create: { consultaId, medicoId, datos: datosJson },
      update: { datos: datosJson },
    });
  }
}

async function guardarDiagnosticos(
  transaccion: Prisma.TransactionClient,
  medicoId: string,
  consultaId: string,
  diagnosticos: { descripcion: string; principal: boolean }[],
) {
  await transaccion.diagnosticoConsulta.deleteMany({ where: { medicoId, consultaId } });
  if (diagnosticos.length > 0) {
    await transaccion.diagnosticoConsulta.createMany({
      data: diagnosticos.map((diagnostico) => ({
        medicoId,
        consultaId,
        descripcion: diagnostico.descripcion,
        principal: diagnostico.principal,
      })),
    });
  }
}

export async function crearConsulta(
  medicoId: string,
  usuarioId: string,
  especialidad: string,
  datos: DatosCrearConsulta,
) {
  const paciente = await baseDeDatos.paciente.findFirst({
    where: { id: datos.pacienteId, medicoId, estado: "ACTIVO" },
    select: { id: true },
  });
  if (!paciente) {
    throw new ErrorAplicacion("No se encontró un paciente activo en tu registro.", 404, "PACIENTE_NO_ENCONTRADO");
  }

  if (datos.turnoId) {
    const turno = await baseDeDatos.turno.findFirst({
      where: { id: datos.turnoId, medicoId, pacienteId: datos.pacienteId },
      select: { id: true, estado: true },
    });
    if (!turno) {
      throw new ErrorAplicacion("El turno no pertenece al paciente seleccionado.", 400, "TURNO_PACIENTE_INVALIDO");
    }
    if (
      turno.estado !== EstadoTurno.PENDIENTE &&
      turno.estado !== EstadoTurno.CONFIRMADO &&
      turno.estado !== EstadoTurno.ATENDIDO
    ) {
<<<<<<< HEAD
      throw new ErrorAplicacion(
        "No se puede iniciar una consulta desde un turno cancelado o ausente.",
        409,
        "TURNO_NO_ATENDIBLE",
      );
=======
      throw new ErrorAplicacion("No se puede iniciar una consulta desde un turno cancelado o ausente.", 409, "TURNO_NO_ATENDIBLE");
>>>>>>> f53af71b14d73d29be78bb8f9e1da8c076b51dcb
    }
  }

  if (datos.coberturaId) {
    const cobertura = await baseDeDatos.coberturaMedica.findFirst({
      where: {
        id: datos.coberturaId,
        medicoId,
        pacienteId: datos.pacienteId,
        activa: true,
        vigenteDesde: { lte: new Date() },
        OR: [{ vigenteHasta: null }, { vigenteHasta: { gte: new Date() } }],
      },
      select: { id: true, prestador: true, plan: true, numeroAfiliado: true },
    });
    if (!cobertura) {
      throw new ErrorAplicacion("La cobertura no pertenece al paciente seleccionado.", 400, "COBERTURA_PACIENTE_INVALIDA");
    }
  }

  return baseDeDatos.$transaction(async (transaccion) => {
    const consultaPrevia = await transaccion.consulta.findFirst({
      where: { medicoId, pacienteId: datos.pacienteId },
      select: { id: true },
    });
    const tipo = datos.tipo ?? (consultaPrevia ? TipoConsulta.SEGUIMIENTO : TipoConsulta.PRIMERA_CONSULTA);

    const cobertura = datos.coberturaId
      ? await transaccion.coberturaMedica.findFirst({
<<<<<<< HEAD
        where: { id: datos.coberturaId, medicoId, pacienteId: datos.pacienteId, activa: true, vigenteDesde: { lte: new Date() } },
        select: { prestador: true, plan: true, numeroAfiliado: true },
      })
=======
          where: {
            id: datos.coberturaId,
            medicoId,
            pacienteId: datos.pacienteId,
            activa: true,
            vigenteDesde: { lte: new Date() },
            OR: [{ vigenteHasta: null }, { vigenteHasta: { gte: new Date() } }],
          },
          select: { prestador: true, plan: true, numeroAfiliado: true },
        })
>>>>>>> f53af71b14d73d29be78bb8f9e1da8c076b51dcb
      : null;

    const consulta = await transaccion.consulta.create({
      data: {
        medicoId,
        pacienteId: datos.pacienteId,
        ...(datos.turnoId !== undefined ? { turnoId: datos.turnoId } : {}),
        ...(datos.coberturaId !== undefined ? { coberturaId: datos.coberturaId } : {}),
        tipo,
        estado: EstadoConsulta.BORRADOR,
        ...(datos.motivoConsulta !== undefined ? { motivoConsulta: datos.motivoConsulta } : {}),
        ...(datos.sintomasEvolucion !== undefined ? { sintomasEvolucion: datos.sintomasEvolucion } : {}),
        ...(datos.examenFisico !== undefined ? { examenFisico: datos.examenFisico } : {}),
        ...(datos.estudiosRevisados !== undefined ? { estudiosRevisados: datos.estudiosRevisados } : {}),
        ...(datos.planTratamiento !== undefined ? { planTratamiento: datos.planTratamiento } : {}),
        ...(datos.observaciones !== undefined ? { observaciones: datos.observaciones } : {}),
        ...(cobertura
          ? {
            coberturaPrestador: cobertura.prestador,
            coberturaPlan: cobertura.plan,
            coberturaNumeroAfiliado: cobertura.numeroAfiliado,
          }
          : {}),
      },
    });

    await guardarDiagnosticos(transaccion, medicoId, consulta.id, datos.diagnosticos);
    await guardarDatosEspecialidad(transaccion, medicoId, consulta.id, especialidad, datos.datosEspecialidad);

    await transaccion.auditoria.create({
      data: {
        medicoId,
        usuarioId,
        entidad: "CONSULTA",
        registroId: consulta.id,
        accion: AccionAuditoria.CREAR,
        datosNuevos: { estado: EstadoConsulta.BORRADOR, tipo },
      },
    });

    return transaccion.consulta.findUniqueOrThrow({
      where: { id: consulta.id },
      include: { diagnosticos: true, urologia: true, reumatologia: true, rectificaciones: true },
    });
  });
}

export async function listarConsultasPaciente(
  medicoId: string,
  usuarioId: string,
  pacienteId: string,
  incluirBorradores: boolean,
) {
  const paciente = await baseDeDatos.paciente.findFirst({
    where: { id: pacienteId, medicoId },
    select: { id: true },
  });
  if (!paciente) throw new ErrorAplicacion("No se encontró el paciente solicitado.", 404, "PACIENTE_NO_ENCONTRADO");

  return baseDeDatos.$transaction(async (transaccion) => {
    const consultas = await transaccion.consulta.findMany({
      where: { medicoId, pacienteId, ...(incluirBorradores ? {} : { estado: EstadoConsulta.FINALIZADA }) },
      include: { diagnosticos: true, urologia: true, reumatologia: true, rectificaciones: true },
      orderBy: [{ fechaHora: "desc" }, { creadoEn: "desc" }],
    });
    await transaccion.auditoria.create({
      data: {
        medicoId,
        usuarioId,
        entidad: "HISTORIA_CLINICA",
        registroId: pacienteId,
        accion: AccionAuditoria.CONSULTAR,
        datosNuevos: { cantidadConsultas: consultas.length },
      },
    });
    return consultas;
  });
}

export async function obtenerConsulta(medicoId: string, usuarioId: string, consultaId: string) {
  return baseDeDatos.$transaction(async (transaccion) => {
    const consulta = await transaccion.consulta.findFirst({
      where: { id: consultaId, medicoId },
      include: { diagnosticos: true, urologia: true, reumatologia: true, rectificaciones: true },
    });
    if (!consulta) throw errorConsultaNoEncontrada();
    await transaccion.auditoria.create({
      data: {
        medicoId,
        usuarioId,
        entidad: "CONSULTA",
        registroId: consultaId,
        accion: AccionAuditoria.CONSULTAR,
        datosNuevos: { estado: consulta.estado },
      },
    });
    return consulta;
  });
}

export async function actualizarConsulta(
  medicoId: string,
  usuarioId: string,
  especialidad: string,
  consultaId: string,
  datos: DatosActualizarConsulta,
) {
  return baseDeDatos.$transaction(async (transaccion) => {
    const anterior = await transaccion.consulta.findFirst({
      where: { id: consultaId, medicoId },
      select: { id: true, estado: true, pacienteId: true, coberturaId: true, coberturaPrestador: true, coberturaPlan: true, coberturaNumeroAfiliado: true },
    });
    if (!anterior) throw errorConsultaNoEncontrada();
    if (anterior.estado !== EstadoConsulta.BORRADOR) {
      throw new ErrorAplicacion("Una consulta finalizada no puede editarse. Registrá una rectificación.", 409, "CONSULTA_FINALIZADA");
    }

    const coberturaSeleccionada = datos.coberturaId && datos.coberturaId !== anterior.coberturaId
      ? await transaccion.coberturaMedica.findFirst({
<<<<<<< HEAD
        where: {
          id: datos.coberturaId,
          medicoId,
          pacienteId: anterior.pacienteId,
          activa: true,
          vigenteDesde: { lte: new Date() },
        },
        select: { id: true, prestador: true, plan: true, numeroAfiliado: true },
      })
=======
          where: {
            id: datos.coberturaId,
            medicoId,
            pacienteId: anterior.pacienteId,
            activa: true,
            vigenteDesde: { lte: new Date() },
            OR: [{ vigenteHasta: null }, { vigenteHasta: { gte: new Date() } }],
          },
          select: { id: true, prestador: true, plan: true, numeroAfiliado: true },
        })
>>>>>>> f53af71b14d73d29be78bb8f9e1da8c076b51dcb
      : null;
    if (datos.coberturaId && datos.coberturaId !== anterior.coberturaId && !coberturaSeleccionada) {
      throw new ErrorAplicacion("La cobertura seleccionada no está vigente o no pertenece al paciente.", 409, "COBERTURA_NO_VIGENTE");
    }

    const resultadoActualizacion = await transaccion.consulta.updateMany({
      where: { id: consultaId, medicoId, estado: EstadoConsulta.BORRADOR },
      data: {
        ...(datos.coberturaId !== undefined ? {
          coberturaId: datos.coberturaId,
          coberturaPrestador: datos.coberturaId === anterior.coberturaId
            ? anterior.coberturaPrestador
            : coberturaSeleccionada?.prestador ?? null,
          coberturaPlan: datos.coberturaId === anterior.coberturaId
            ? anterior.coberturaPlan
            : coberturaSeleccionada?.plan ?? null,
          coberturaNumeroAfiliado: datos.coberturaId === anterior.coberturaId
            ? anterior.coberturaNumeroAfiliado
            : coberturaSeleccionada?.numeroAfiliado ?? null,
        } : {}),
        ...(datos.tipo !== undefined ? { tipo: datos.tipo } : {}),
        ...(datos.motivoConsulta !== undefined ? { motivoConsulta: datos.motivoConsulta } : {}),
        ...(datos.sintomasEvolucion !== undefined ? { sintomasEvolucion: datos.sintomasEvolucion } : {}),
        ...(datos.examenFisico !== undefined ? { examenFisico: datos.examenFisico } : {}),
        ...(datos.estudiosRevisados !== undefined ? { estudiosRevisados: datos.estudiosRevisados } : {}),
        ...(datos.planTratamiento !== undefined ? { planTratamiento: datos.planTratamiento } : {}),
        ...(datos.observaciones !== undefined ? { observaciones: datos.observaciones } : {}),
      },
    });
    if (resultadoActualizacion.count !== 1) {
      throw new ErrorAplicacion("La consulta dejó de ser un borrador y no puede modificarse.", 409, "CONSULTA_FINALIZADA");
    }

    if (datos.diagnosticos !== undefined) {
      await guardarDiagnosticos(transaccion, medicoId, consultaId, datos.diagnosticos);
    }
    await guardarDatosEspecialidad(transaccion, medicoId, consultaId, especialidad, datos.datosEspecialidad);

    await transaccion.auditoria.create({
      data: {
        medicoId,
        usuarioId,
        entidad: "CONSULTA",
        registroId: consultaId,
        accion: AccionAuditoria.ACTUALIZAR,
        datosNuevos: { camposModificados: Object.keys(datos) },
      },
    });

    return transaccion.consulta.findUniqueOrThrow({
      where: { id: consultaId },
      include: { diagnosticos: true, urologia: true, reumatologia: true, rectificaciones: true },
    });
  });
}

export async function finalizarConsulta(medicoId: string, usuarioId: string, consultaId: string) {
  return baseDeDatos.$transaction(async (transaccion) => {
    const consulta = await transaccion.consulta.findFirst({
      where: { id: consultaId, medicoId },
      select: { id: true, estado: true },
    });
    if (!consulta) throw errorConsultaNoEncontrada();
    if (consulta.estado !== EstadoConsulta.BORRADOR) {
      throw new ErrorAplicacion("La consulta ya fue finalizada.", 409, "CONSULTA_YA_FINALIZADA");
    }

    const resultadoFinalizacion = await transaccion.consulta.updateMany({
      where: { id: consultaId, medicoId, estado: EstadoConsulta.BORRADOR },
      data: { estado: EstadoConsulta.FINALIZADA, finalizadaEn: new Date() },
    });
    if (resultadoFinalizacion.count !== 1) {
      throw new ErrorAplicacion("La consulta ya fue finalizada o modificada por otra operación.", 409, "CONSULTA_YA_FINALIZADA");
    }
    await transaccion.auditoria.create({
      data: {
        medicoId,
        usuarioId,
        entidad: "CONSULTA",
        registroId: consultaId,
        accion: AccionAuditoria.FINALIZAR,
        datosNuevos: { estado: EstadoConsulta.FINALIZADA },
      },
    });
    return transaccion.consulta.findFirstOrThrow({
      where: { id: consultaId, medicoId },
      include: { diagnosticos: true, urologia: true, reumatologia: true, rectificaciones: true },
    });
  });
}

export async function rectificarConsulta(
  medicoId: string,
  usuarioId: string,
  consultaId: string,
  datos: DatosRectificarConsulta,
) {
  return baseDeDatos.$transaction(async (transaccion) => {
    const consulta = await transaccion.consulta.findFirst({
      where: { id: consultaId, medicoId },
      select: { id: true, estado: true },
    });
    if (!consulta) throw errorConsultaNoEncontrada();
    if (consulta.estado !== EstadoConsulta.FINALIZADA) {
      throw new ErrorAplicacion("Solo se pueden rectificar consultas finalizadas.", 409, "CONSULTA_NO_FINALIZADA");
    }

    const rectificacion = await transaccion.rectificacionConsulta.create({
      data: { medicoId, usuarioId, consultaId, motivo: datos.motivo, contenido: datos.contenido },
    });
    await transaccion.auditoria.create({
      data: {
        medicoId,
        usuarioId,
        entidad: "CONSULTA",
        registroId: consultaId,
        accion: AccionAuditoria.RECTIFICAR,
        datosNuevos: { rectificacionId: rectificacion.id },
      },
    });
    return rectificacion;
  });
}
