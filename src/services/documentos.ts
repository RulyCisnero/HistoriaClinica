import { solicitarApi } from "./api";
import type { ClinicalDocument, ClinicalDocumentCategory } from "../types";

type DocumentoApi = {
  id: string;
  pacienteId: string;
  consultaId: string | null;
  nombreArchivo: string;
  categoria: "LABORATORIO" | "DIAGNOSTICO_POR_IMAGENES" | "INFORME_MEDICO" | "ANALISIS" | "OTRO";
  tipoMime: string;
  tamanioBytes: string;
  descripcion: string | null;
  creadoEn: string;
};

const categoriasApi: Record<ClinicalDocumentCategory, DocumentoApi["categoria"]> = {
  Laboratorio: "LABORATORIO",
  "Diagnóstico por imágenes": "DIAGNOSTICO_POR_IMAGENES",
  "Informe médico": "INFORME_MEDICO",
  Análisis: "ANALISIS",
  Otro: "OTRO",
};

const categoriasUi: Record<DocumentoApi["categoria"], ClinicalDocumentCategory> = {
  LABORATORIO: "Laboratorio",
  DIAGNOSTICO_POR_IMAGENES: "Diagnóstico por imágenes",
  INFORME_MEDICO: "Informe médico",
  ANALISIS: "Análisis",
  OTRO: "Otro",
};

function mapearDocumento(documento: DocumentoApi): ClinicalDocument {
  return {
    id: documento.id,
    patientId: documento.pacienteId,
    ...(documento.consultaId ? { consultationId: documento.consultaId } : {}),
    name: documento.nombreArchivo,
    category: categoriasUi[documento.categoria],
    mimeType: documento.tipoMime,
    size: Number(documento.tamanioBytes),
    uploadedAt: documento.creadoEn.slice(0, 10),
    notes: documento.descripcion ?? "",
  };
}

export async function listarDocumentos(pacienteId: string) {
  const respuesta = await solicitarApi<{ documentos: DocumentoApi[] }>(`/documentos/paciente/${pacienteId}`);
  return respuesta.documentos.map(mapearDocumento);
}

export async function subirDocumento(datos: {
  pacienteId: string;
  categoria: ClinicalDocumentCategory;
  descripcion: string;
  archivo: File;
  consultaId?: string;
}) {
  const formulario = new FormData();
  formulario.set("archivo", datos.archivo);
  formulario.set("categoria", categoriasApi[datos.categoria]);
  if (datos.descripcion.trim()) formulario.set("descripcion", datos.descripcion.trim());
  if (datos.consultaId) formulario.set("consultaId", datos.consultaId);
  const respuesta = await solicitarApi<{ documento: DocumentoApi }>(
    `/documentos/paciente/${datos.pacienteId}`,
    { method: "POST", body: formulario },
  );
  return mapearDocumento(respuesta.documento);
}

export async function descargarDocumento(documentoId: string) {
  const base = (import.meta.env.VITE_API_URL as string | undefined)?.replace(/\/$/, "") || "http://localhost:3000";
  const respuesta = await fetch(`${base}/api/v1/documentos/${documentoId}/archivo`, { credentials: "include" });
  if (!respuesta.ok) {
    const cuerpo = await respuesta.json().catch(() => null) as { error?: { mensaje?: string } } | null;
    throw new Error(cuerpo?.error?.mensaje || "No se pudo descargar el documento.");
  }
  const archivo = await respuesta.blob();
  const url = URL.createObjectURL(archivo);
  const disposicion = respuesta.headers.get("Content-Disposition") ?? "";
  const nombreCodificado = disposicion.match(/filename\*=UTF-8''([^;]+)/i)?.[1];
  const nombre = nombreCodificado ? decodeURIComponent(nombreCodificado) : "documento-clinico";
  const enlace = document.createElement("a");
  enlace.href = url;
  enlace.download = nombre;
  document.body.append(enlace);
  enlace.click();
  enlace.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
