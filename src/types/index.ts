export type Specialty = "Urología" | "Reumatología";
export type Section =
  "Inicio" | "Agenda" | "Pacientes" | "Consultas" | "Documentos" | "Configuración";
export type Identificador = string | number;
export type InsuranceCoverage = {
  id: Identificador;
  provider: string;
  plan: string;
  memberNumber: string;
  status: "Activa" | "Inactiva";
  validFrom?: string;
  validTo?: string;
};
export type Patient = {
  id: Identificador;
  dni: string;
  firstName: string;
  lastName: string;
  birth: string;
  phone: string;
  email: string;
  lastVisit: string;
  status: string;
  personal: string;
  family: string;
  allergies: string;
  medication: string;
  insuranceCoverages?: InsuranceCoverage[];
  antecedentes?: { id: string; category: "PERSONAL" | "FAMILIAR" | "ALERGIA" | "MEDICACION_HABITUAL" | "OTRO"; description: string; startDate: string; endDate: string; active: boolean }[];
};
export type AppointmentStatus = "Pendiente" | "Confirmado" | "Atendido" | "Cancelado" | "Ausente";
export type Appointment = {
  id: Identificador;
  patientId: Identificador;
  appointmentId?: Identificador;
  date: string;
  time: string;
  reason: string;
  status: AppointmentStatus;
};
export type Consultation = {
  id: Identificador;
  patientId: Identificador;
  date: string;
  time: string;
  type: "Primera consulta" | "Seguimiento";
  status: "Borrador" | "Finalizada";
  reason: string;
  symptoms: string;
  exam: string;
  studies: string;
  diagnosis: string;
  plan: string;
  notes: string;
  coverage?: InsuranceCoverage | null;
  rectification?: string;
};
export type ClinicalDocumentCategory =
  | "Laboratorio"
  | "Diagnóstico por imágenes"
  | "Informe médico"
  | "Análisis"
  | "Otro";

export type ClinicalDocument = {
  id: Identificador;
  patientId: Identificador;
  consultationId?: Identificador;
  name: string;
  category: ClinicalDocumentCategory;
  mimeType: string;
  size: number;
  uploadedAt: string;
  notes: string;
  dataUrl?: string;
};

export type Doctor = { name: string; role: string; initials: string; color: string };
