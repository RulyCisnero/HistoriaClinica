import { CalendarDays, Download, FileImage, FileText } from "lucide-react";
import { useState } from "react";
import type { ClinicalDocument, Consultation, Patient } from "../../types";
import { fullName } from "../../utils/formatters";
import { EmptyState } from "../shared/EmptyState";
import { descargarDocumento } from "../../services/documentos";

export function DocumentList({ documents, patients, consultations }: {
  documents: ClinicalDocument[]; patients: Patient[]; consultations: Consultation[];
}) {
  const [descargando, setDescargando] = useState<string | number | null>(null);
  const [error, setError] = useState("");
  if (documents.length === 0) return <EmptyState icon={FileText} title="Todavía no hay documentos" text="Los estudios y archivos que adjuntes aparecerán en esta sección."/>;
  const descargar = async (id: string | number) => {
    setDescargando(id); setError("");
    try { await descargarDocumento(String(id)); }
    catch (fallo) { setError(fallo instanceof Error ? fallo.message : "No se pudo descargar el archivo."); }
    finally { setDescargando(null); }
  };
  return (
    <div className="clinical-document-list">
      {error && <p className="form-error" role="alert">{error}</p>}
      {documents.map(document => {
        const paciente = patients.find(item => item.id === document.patientId);
        const consulta = consultations.find(item => item.id === document.consultationId);
        const esImagen = document.mimeType.startsWith("image/");
        return (
          <article className="clinical-document-row" key={document.id}>
            <div className="clinical-document-icon">{esImagen ? <FileImage size={20}/> : <FileText size={20}/>}</div>
            <div className="clinical-document-info">
              <strong>{document.name}</strong>
              <span>{paciente ? fullName(paciente) : "Paciente"} · {document.category}</span>
              {consulta && <small>Consulta: {new Date(consulta.date + "T12:00:00").toLocaleDateString("es-AR")} · {consulta.reason || consulta.type}</small>}
              <small><CalendarDays size={12}/> {new Date(document.uploadedAt + "T12:00:00").toLocaleDateString("es-AR")} · {(document.size / 1024).toFixed(0)} KB</small>
              {document.notes && <p>{document.notes}</p>}
            </div>
            <div className="clinical-document-actions">
              <span className="file-type">{document.mimeType === "application/pdf" ? "PDF" : esImagen ? "Imagen" : "Archivo"}</span>
              <button className="icon-button" onClick={() => descargar(document.id)} disabled={descargando !== null} title="Descargar documento" aria-label={`Descargar ${document.name}`}>
                <Download size={16}/>
              </button>
              {descargando === document.id && <small>Descargando...</small>}
            </div>
          </article>
        );
      })}
    </div>
  );
}
