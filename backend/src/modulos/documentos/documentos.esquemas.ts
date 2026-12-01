import { CategoriaDocumento } from "@prisma/client";
import { z } from "zod";

export const esquemaSubirDocumento = z.object({
  categoria: z.nativeEnum(CategoriaDocumento),
  consultaId: z.string().uuid().optional(),
  descripcion: z.string().trim().max(2000).optional(),
}).strict();

export const esquemaIdDocumento = z.string().uuid();

export const esquemaListarDocumentos = z.object({
  consultaId: z.string().uuid().optional(),
});

export type DatosSubirDocumento = z.infer<typeof esquemaSubirDocumento>;
