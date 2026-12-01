import { TipoConsulta } from "@prisma/client";
import { z } from "zod";

const esquemaTextoOpcional = z.string().trim().max(20000).nullable().optional();
const esquemaDiagnosticos = z.array(z.object({
  descripcion: z.string().trim().min(2).max(2000),
  principal: z.boolean().default(false),
}).strict()).max(20);

const esquemaDatosEspecialidad = z.record(z.string(), z.unknown()).optional();

export const esquemaCrearConsulta = z.object({
  pacienteId: z.string().uuid(),
  turnoId: z.string().uuid().nullable().optional(),
  coberturaId: z.string().uuid().nullable().optional(),
  tipo: z.nativeEnum(TipoConsulta).optional(),
  motivoConsulta: esquemaTextoOpcional,
  sintomasEvolucion: esquemaTextoOpcional,
  examenFisico: esquemaTextoOpcional,
  estudiosRevisados: esquemaTextoOpcional,
  planTratamiento: esquemaTextoOpcional,
  observaciones: esquemaTextoOpcional,
  diagnosticos: esquemaDiagnosticos.default([]),
  datosEspecialidad: esquemaDatosEspecialidad,
}).strict();

export const esquemaActualizarConsulta = z.object({
  coberturaId: z.string().uuid().nullable().optional(),
  tipo: z.nativeEnum(TipoConsulta).optional(),
  motivoConsulta: esquemaTextoOpcional,
  sintomasEvolucion: esquemaTextoOpcional,
  examenFisico: esquemaTextoOpcional,
  estudiosRevisados: esquemaTextoOpcional,
  planTratamiento: esquemaTextoOpcional,
  observaciones: esquemaTextoOpcional,
  diagnosticos: esquemaDiagnosticos.optional(),
  datosEspecialidad: esquemaDatosEspecialidad,
}).strict().refine((datos) => Object.keys(datos).length > 0, {
  message: "Ingresá al menos un campo para actualizar.",
});

export const esquemaRectificarConsulta = z.object({
  motivo: z.string().trim().min(5).max(5000),
  contenido: z.string().trim().min(2).max(20000),
}).strict();

export const esquemaIdConsulta = z.string().uuid();

export const esquemaListarConsultas = z.object({
  incluirBorradores: z.enum(["true", "false"]).default("true").transform((valor) => valor === "true"),
});

export type DatosCrearConsulta = z.infer<typeof esquemaCrearConsulta>;
export type DatosActualizarConsulta = z.infer<typeof esquemaActualizarConsulta>;
export type DatosRectificarConsulta = z.infer<typeof esquemaRectificarConsulta>;
