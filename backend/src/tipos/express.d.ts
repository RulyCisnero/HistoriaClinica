import type { Especialidad } from "@prisma/client";

export interface ContextoAutenticacion {
  sesionId: string;
  usuarioId: string;
  medicoId: string;
  email: string;
  nombre: string;
  apellido: string;
  especialidad: Especialidad;
}

declare global {
  namespace Express {
    interface Request {
      autenticacion?: ContextoAutenticacion;
    }
  }
}

export {};
