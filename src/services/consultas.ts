import { enviarJson, solicitarApi } from "./api";
import type { Consultation, InsuranceCoverage } from "../types";

type DiagnosticoApi = { id: string; descripcion: string; principal: boolean };
type RectificacionApi = { id: string; motivo: string; contenido: string; creadoEn: string };
type ConsultaApi = {
  id: string; pacienteId: string; turnoId: string | null; fechaHora: string;
  tipo: "PRIMERA_CONSULTA" | "SEGUIMIENTO";
  estado: "BORRADOR" | "FINALIZADA";
  motivoConsulta: string | null; sintomasEvolucion: string | null;
  examenFisico: string | null; estudiosRevisados: string | null;
  planTratamiento: string | null; observaciones: string | null;
  coberturaId: string | null; coberturaPrestador: string | null;
  coberturaPlan: string | null; coberturaNumeroAfiliado: string | null;
  diagnosticos: DiagnosticoApi[];
  rectificaciones: RectificacionApi[];
  urologia?: { datos: Record<string, unknown> } | null;
  reumatologia?: { datos: Record<string, unknown> } | null;
};

function mapearConsulta(consulta: ConsultaApi): Consultation {
  const fecha = new Date(consulta.fechaHora);
  const fechaPartes = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Argentina/Buenos_Aires", year: "numeric", month: "2-digit", day: "2-digit",
  }).formatToParts(fecha);
  const valores = Object.fromEntries(fechaPartes.map(parte => [parte.type, parte.value]));
  const hora = new Intl.DateTimeFormat("es-AR", {
    timeZone: "America/Argentina/Buenos_Aires", hour: "2-digit", minute: "2-digit", hourCycle: "h23",
  }).format(fecha);
  const cobertura: InsuranceCoverage | null = consulta.coberturaPrestador ? {
    id: consulta.coberturaId ?? `snapshot-${consulta.id}`,
    provider: consulta.coberturaPrestador,
    plan: consulta.coberturaPlan ?? "Sin plan informado",
    memberNumber: consulta.coberturaNumeroAfiliado ?? "No informado",
    status: "Activa",
  } : null;
  return {
    id: consulta.id,
    patientId: consulta.pacienteId,
    ...(consulta.turnoId ? { appointmentId: consulta.turnoId } : {}),
    date: `${valores.year}-${valores.month}-${valores.day}`,
    time: hora,
    type: consulta.tipo === "PRIMERA_CONSULTA" ? "Primera consulta" : "Seguimiento",
    status: consulta.estado === "BORRADOR" ? "Borrador" : "Finalizada",
    reason: consulta.motivoConsulta ?? "",
    symptoms: consulta.sintomasEvolucion ?? "",
    exam: consulta.examenFisico ?? "",
    studies: consulta.estudiosRevisados ?? "",
    diagnosis: consulta.diagnosticos.map(item => item.descripcion).join("\n"),
    plan: consulta.planTratamiento ?? "",
    notes: consulta.observaciones ?? "",
    coverage: cobertura,
    ...(consulta.rectificaciones.length ? {
      rectification: consulta.rectificaciones.map(item => `${item.motivo}: ${item.contenido}`).join("\n"),
    } : {}),
  };
}

function datosConsulta(consulta: Partial<Consultation>) {
  return {
    ...(consulta.coverage !== undefined ? { coberturaId: consulta.coverage ? String(consulta.coverage.id) : null } : {}),
    ...(consulta.type !== undefined ? { tipo: consulta.type === "Primera consulta" ? "PRIMERA_CONSULTA" : "SEGUIMIENTO" } : {}),
    ...(consulta.reason !== undefined ? { motivoConsulta: consulta.reason } : {}),
    ...(consulta.symptoms !== undefined ? { sintomasEvolucion: consulta.symptoms } : {}),
    ...(consulta.exam !== undefined ? { examenFisico: consulta.exam } : {}),
    ...(consulta.studies !== undefined ? { estudiosRevisados: consulta.studies } : {}),
    ...(consulta.plan !== undefined ? { planTratamiento: consulta.plan } : {}),
    ...(consulta.notes !== undefined ? { observaciones: consulta.notes } : {}),
    ...(consulta.diagnosis !== undefined ? {
      diagnosticos: consulta.diagnosis.trim()
        ? [{ descripcion: consulta.diagnosis.trim(), principal: true }]
        : [],
    } : {}),
  };
}

export async function listarConsultasPaciente(pacienteId: string) {
  const respuesta = await solicitarApi<{ consultas: ConsultaApi[] }>(`/consultas/paciente/${pacienteId}?incluirBorradores=true`);
  return respuesta.consultas.map(mapearConsulta);
}

export async function obtenerConsulta(consultaId: string) {
  const respuesta = await solicitarApi<{ consulta: ConsultaApi }>(`/consultas/${consultaId}`);
  return mapearConsulta(respuesta.consulta);
}

export async function crearConsulta(pacienteId: string, coberturaId?: string, turnoId?: string) {
  const respuesta = await solicitarApi<{ consulta: ConsultaApi }>("/consultas", enviarJson("POST", {
    pacienteId,
    ...(coberturaId ? { coberturaId } : {}),
    ...(turnoId ? { turnoId } : {}),
    diagnosticos: [],
  }));
  return mapearConsulta(respuesta.consulta);
}

export async function guardarConsulta(consulta: Consultation) {
  const respuesta = await solicitarApi<{ consulta: ConsultaApi }>(
    `/consultas/${consulta.id}`,
    enviarJson("PATCH", datosConsulta(consulta)),
  );
  return mapearConsulta(respuesta.consulta);
}

export async function finalizarConsulta(consultaId: string) {
  const respuesta = await solicitarApi<{ consulta: ConsultaApi }>(
    `/consultas/${consultaId}/finalizar`,
    enviarJson("POST", {}),
  );
  return mapearConsulta(respuesta.consulta);
}

export async function rectificarConsulta(consultaId: string, motivo: string, contenido: string) {
  return solicitarApi(`/consultas/${consultaId}/rectificaciones`, enviarJson("POST", { motivo, contenido }));
}
