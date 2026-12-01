import { solicitarApi, enviarJson } from "./api";
import type { Patient } from "../types";

type PacienteApi = {
  id: string;
  dni: string;
  nombre: string;
  apellido: string;
  fechaNacimiento: string | null;
  telefono: string | null;
  email: string | null;
  estado: "ACTIVO" | "INACTIVO";
  antecedentes?: AntecedenteApi[];
  coberturas?: CoberturaApi[];
};

type AntecedenteApi = {
  id: string;
  categoria: "PERSONAL" | "FAMILIAR" | "ALERGIA" | "MEDICACION_HABITUAL" | "OTRO";
  descripcion: string;
  fechaInicio: string | null;
  fechaFin: string | null;
  activo: boolean;
};

type CoberturaApi = {
  id: string;
  prestador: string;
  plan: string | null;
  numeroAfiliado: string | null;
  vigenteDesde: string;
  vigenteHasta: string | null;
  activa: boolean;
};

type RespuestaLista = {
  datos: PacienteApi[];
  paginacion: { pagina: number; limite: number; total: number; paginas: number };
};

const fechaLocal = (valor: string | null | undefined) => valor ? valor.slice(0, 10) : "";
const fechaLegible = (valor: string | null | undefined) => valor
  ? new Date(`${fechaLocal(valor)}T12:00:00`).toLocaleDateString("es-AR", { day: "2-digit", month: "short", year: "numeric" })
  : "—";

export function mapearPaciente(paciente: PacienteApi): Patient {
  const antecedentes = paciente.antecedentes ?? [];
  const activos = antecedentes.filter((antecedente) => antecedente.activo);
  const porCategoria = (categoria: AntecedenteApi["categoria"]) =>
    activos.filter((antecedente) => antecedente.categoria === categoria).map((antecedente) => antecedente.descripcion).join("\n") || "Sin datos cargados.";
  return {
    id: paciente.id,
    dni: paciente.dni,
    firstName: paciente.nombre,
    lastName: paciente.apellido,
    birth: fechaLocal(paciente.fechaNacimiento),
    phone: paciente.telefono ?? "",
    email: paciente.email ?? "",
    lastVisit: "—",
    status: paciente.estado === "ACTIVO" ? "Activo" : "Inactivo",
    personal: porCategoria("PERSONAL"),
    family: porCategoria("FAMILIAR"),
    allergies: porCategoria("ALERGIA"),
    medication: porCategoria("MEDICACION_HABITUAL"),
    antecedentes: antecedentes.map((antecedente) => ({
      id: antecedente.id,
      category: antecedente.categoria,
      description: antecedente.descripcion,
      startDate: fechaLocal(antecedente.fechaInicio),
      endDate: fechaLocal(antecedente.fechaFin),
      active: antecedente.activo,
    })),
    insuranceCoverages: (paciente.coberturas ?? []).map((cobertura) => ({
      id: cobertura.id,
      provider: cobertura.prestador,
      plan: cobertura.plan ?? "Sin plan informado",
      memberNumber: cobertura.numeroAfiliado ?? "No informado",
      status: cobertura.activa ? "Activa" : "Inactiva",
      validFrom: fechaLocal(cobertura.vigenteDesde),
      validTo: fechaLocal(cobertura.vigenteHasta),
    })),
  };
}

export async function listarPacientes(busqueda = "", signal?: AbortSignal) {
  const limite = 100;
  const consultarPagina = (pagina: number) => {
    const parametros = new URLSearchParams({ pagina: String(pagina), limite: String(limite) });
    if (busqueda.trim()) parametros.set("q", busqueda.trim());
    return solicitarApi<RespuestaLista>(`/pacientes?${parametros.toString()}`, { signal });
  };

  const primera = await consultarPagina(1);
  const datos = [...primera.datos];
  for (let pagina = 2; pagina <= primera.paginacion.paginas; pagina += 1) {
    const resultado = await consultarPagina(pagina);
    datos.push(...resultado.datos);
  }

  return {
    pacientes: datos.map(mapearPaciente),
    paginacion: { ...primera.paginacion, paginas: primera.paginacion.paginas },
  };
}

export async function obtenerPaciente(pacienteId: string) {
  const respuesta = await solicitarApi<{ paciente: PacienteApi }>(`/pacientes/${pacienteId}`);
  return mapearPaciente(respuesta.paciente);
}

export async function crearPaciente(datos: {
  dni: string; nombre: string; apellido: string; fechaNacimiento?: string;
  telefono?: string; email?: string;
}) {
  const respuesta = await solicitarApi<{ paciente: PacienteApi }>("/pacientes", enviarJson("POST", datos));
  return mapearPaciente(respuesta.paciente);
}

export async function actualizarPaciente(pacienteId: string, datos: {
  nombre?: string; apellido?: string; fechaNacimiento?: string | null;
  telefono?: string | null; email?: string | null; estado?: "ACTIVO" | "INACTIVO";
}) {
  const respuesta = await solicitarApi<{ paciente: PacienteApi }>(`/pacientes/${pacienteId}`, enviarJson("PATCH", datos));
  return mapearPaciente(respuesta.paciente);
}

export async function crearAntecedente(pacienteId: string, datos: {
  categoria: AntecedenteApi["categoria"]; descripcion: string;
  fechaInicio?: string | null; fechaFin?: string | null;
}) {
  await solicitarApi(`/pacientes/${pacienteId}/antecedentes`, enviarJson("POST", datos));
  return obtenerPaciente(pacienteId);
}

export async function actualizarAntecedente(pacienteId: string, antecedenteId: string, datos: {
  categoria?: AntecedenteApi["categoria"]; descripcion?: string;
  fechaInicio?: string | null; fechaFin?: string | null; activo?: boolean;
}) {
  await solicitarApi(`/pacientes/${pacienteId}/antecedentes/${antecedenteId}`, enviarJson("PATCH", datos));
  return obtenerPaciente(pacienteId);
}

export async function crearCobertura(pacienteId: string, datos: {
  prestador: string; plan?: string; numeroAfiliado: string; vigenteDesde: string;
}) {
  await solicitarApi(`/pacientes/${pacienteId}/coberturas`, enviarJson("POST", datos));
  return obtenerPaciente(pacienteId);
}

export async function finalizarCobertura(pacienteId: string, coberturaId: string, vigenteHasta: string) {
  await solicitarApi(`/pacientes/${pacienteId}/coberturas/${coberturaId}/finalizar`, enviarJson("POST", { vigenteHasta }));
  return obtenerPaciente(pacienteId);
}

export { fechaLegible };
