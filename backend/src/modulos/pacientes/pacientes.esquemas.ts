import { EstadoPaciente, CategoriaAntecedente } from "@prisma/client";
import { z } from "zod";

const esquemaFecha = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, "La fecha debe tener formato AAAA-MM-DD.")
  .refine((valor) => {
    const fecha = new Date(`${valor}T00:00:00.000Z`);
    return !Number.isNaN(fecha.getTime()) && fecha.toISOString().slice(0, 10) === valor;
  }, "La fecha indicada no es válida.");

const esquemaDni = z
  .string()
  .trim()
  .transform((valor) => valor.replace(/[.\s-]/g, ""))
  .pipe(z.string().regex(/^\d{6,12}$/, "El DNI debe contener entre 6 y 12 dígitos."));

const esquemaFechaNacimiento = esquemaFecha.refine(
  (valor) => valor <= new Date().toISOString().slice(0, 10),
  "La fecha de nacimiento no puede ser futura.",
);

const esquemaNombre = z.string().trim().min(2).max(100);
const esquemaTelefono = z.string().trim().max(40).nullable().optional();
const esquemaEmail = z
  .union([z.string().trim().email().max(254), z.literal("")])
  .nullable()
  .optional()
  .transform((valor) => (valor === "" ? null : valor?.toLowerCase()));

export const esquemaCrearPaciente = z.object({
  dni: esquemaDni,
  nombre: esquemaNombre,
  apellido: esquemaNombre,
  fechaNacimiento: esquemaFechaNacimiento.nullable().optional(),
  telefono: esquemaTelefono,
  email: esquemaEmail,
}).strict();

export const esquemaActualizarPaciente = z.object({
  nombre: esquemaNombre.optional(),
  apellido: esquemaNombre.optional(),
  fechaNacimiento: esquemaFechaNacimiento.nullable().optional(),
  telefono: esquemaTelefono,
  email: esquemaEmail,
  estado: z.nativeEnum(EstadoPaciente).optional(),
}).strict().refine((datos) => Object.keys(datos).length > 0, {
  message: "Ingresá al menos un campo para actualizar.",
});

export const esquemaListarPacientes = z.object({
  q: z.string().trim().max(100).optional(),
  estado: z.nativeEnum(EstadoPaciente).optional(),
  pagina: z.coerce.number().int().min(1).default(1),
  limite: z.coerce.number().int().min(1).max(100).default(20),
});

const esquemaAntecedenteBase = {
  categoria: z.nativeEnum(CategoriaAntecedente),
  descripcion: z.string().trim().min(2).max(5000),
  fechaInicio: esquemaFecha.nullable().optional(),
  fechaFin: esquemaFecha.nullable().optional(),
};

const esquemaRangoFechasAntecedente = (datos: {
  fechaInicio?: string | null | undefined;
  fechaFin?: string | null | undefined;
}) => {
  if (!datos.fechaInicio || !datos.fechaFin) return true;
  return datos.fechaFin >= datos.fechaInicio;
};

export const esquemaCrearAntecedente = z.object(esquemaAntecedenteBase)
  .strict()
  .refine(esquemaRangoFechasAntecedente, {
    message: "La fecha de finalización no puede ser anterior a la fecha de inicio.",
    path: ["fechaFin"],
  });

export const esquemaActualizarAntecedente = z.object({
  ...esquemaAntecedenteBase,
  activo: z.boolean().optional(),
})
  .partial()
  .strict()
  .refine((datos) => Object.keys(datos).length > 0, {
    message: "Ingresá al menos un campo para actualizar.",
  })
  .refine(esquemaRangoFechasAntecedente, {
    message: "La fecha de finalización no puede ser anterior a la fecha de inicio.",
    path: ["fechaFin"],
  });

export const esquemaCrearCobertura = z.object({
  prestador: z.string().trim().min(2).max(120),
  plan: z.string().trim().max(120).nullable().optional(),
  numeroAfiliado: z.string().trim().max(80).nullable().optional(),
  vigenteDesde: esquemaFecha,
}).strict();

export const esquemaFinalizarCobertura = z.object({
  vigenteHasta: esquemaFecha,
}).strict();

export const esquemaId = z.string().uuid();

export type DatosCrearPaciente = z.infer<typeof esquemaCrearPaciente>;
export type DatosActualizarPaciente = z.infer<typeof esquemaActualizarPaciente>;
export type FiltrosPacientes = z.infer<typeof esquemaListarPacientes>;
export type DatosCrearAntecedente = z.infer<typeof esquemaCrearAntecedente>;
export type DatosActualizarAntecedente = z.infer<typeof esquemaActualizarAntecedente>;
export type DatosCrearCobertura = z.infer<typeof esquemaCrearCobertura>;
