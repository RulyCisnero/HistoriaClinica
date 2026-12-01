import { useEffect, useState } from "react";
import { FileUp, Paperclip } from "lucide-react";
import type { ClinicalDocumentCategory, Consultation, Patient } from "../../types";
import { Modal } from "../shared/Modal";
import { FormField } from "../shared/FormField";
import { listarConsultasPaciente } from "../../services/consultas";

const categories: ClinicalDocumentCategory[] = ["Laboratorio", "Diagnóstico por imágenes", "Informe médico", "Análisis", "Otro"];
const MAX_FILE_SIZE = 15 * 1024 * 1024;
const ACCEPTED_TYPES = ["application/pdf", "image/jpeg", "image/png", "image/webp"];

export function DocumentUploadModal({
  patients, consultations, initialPatientId, onClose, onSave,
}: {
  patients: Patient[];
  consultations: Consultation[];
  initialPatientId?: string | number;
  onClose: () => void;
  onSave: (datos: { pacienteId: string; consultaId?: string; categoria: ClinicalDocumentCategory; descripcion: string; archivo: File }) => Promise<void>;
}) {
  const [file, setFile] = useState<File | null>(null);
  const [patientId, setPatientId] = useState(String(initialPatientId ?? ""));
  const [consultationId, setConsultationId] = useState("");
  const [category, setCategory] = useState<ClinicalDocumentCategory>("Laboratorio");
  const [notes, setNotes] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [consultasPaciente, setConsultasPaciente] = useState<Consultation[]>([]);
  const [cargandoConsultas, setCargandoConsultas] = useState(false);

  const selectFile = (selected?: File) => {
    setError("");
    setFile(null);
    if (!selected) return;
    if (!ACCEPTED_TYPES.includes(selected.type)) {
      setError("Formato no permitido. Adjuntá PDF, JPG, PNG o WEBP.");
      return;
    }
    if (selected.size > MAX_FILE_SIZE) {
      setError("El archivo supera el máximo de 15 MB.");
      return;
    }
    setFile(selected);
  };

  useEffect(() => {
    if (!patientId || !/^[0-9a-f-]{36}$/i.test(patientId)) {
      setConsultasPaciente([]);
      return;
    }
    let vigente = true;
    setCargandoConsultas(true);
    listarConsultasPaciente(patientId)
      .then(registros => { if (vigente) setConsultasPaciente(registros); })
      .catch(fallo => { if (vigente) setError(fallo instanceof Error ? fallo.message : "No se pudieron consultar las evoluciones del paciente."); })
      .finally(() => { if (vigente) setCargandoConsultas(false); });
    return () => { vigente = false; };
  }, [patientId]);

  const patientConsultations = (consultasPaciente.length ? consultasPaciente : consultations)
    .filter(item => String(item.patientId) === patientId && item.status === "Finalizada")
    .sort((a, b) => b.date.localeCompare(a.date));

  const save = async () => {
    if (!patientId) { setError("Seleccioná un paciente."); return; }
    if (!file) { setError("Seleccioná un archivo para continuar."); return; }
    setSaving(true);
    setError("");
    try {
      await onSave({
        pacienteId: patientId,
        ...(consultationId ? { consultaId: consultationId } : {}),
        categoria: category,
        descripcion: notes.trim(),
        archivo: file,
      });
    } catch (error) {
      setError(error instanceof Error ? error.message : "No se pudo guardar el documento.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal title="Adjuntar estudio o documento" subtitle="Podés asociarlo directamente al paciente o vincularlo a una consulta." onClose={onClose}>
      <div className="form-stack">
        <FormField label="Paciente *">
          <select value={patientId} onChange={event => { setPatientId(event.target.value); setConsultationId(""); }}>
            <option value="">Seleccionar paciente</option>
            {patients.map(patient => <option key={patient.id} value={patient.id}>{patient.lastName}, {patient.firstName} · DNI {patient.dni}</option>)}
          </select>
        </FormField>
        <FormField label="Consulta relacionada (opcional)">
          <select value={consultationId} onChange={event => setConsultationId(event.target.value)} disabled={!patientId}>
            <option value="">Documento general del paciente</option>
            {patientConsultations.map(consultation => <option key={consultation.id} value={consultation.id}>{new Date(consultation.date + "T12:00:00").toLocaleDateString("es-AR")} · {consultation.reason || consultation.type}</option>)}
          </select>
        </FormField>
        {cargandoConsultas && <p className="form-hint">Cargando consultas del paciente...</p>}
        <FormField label="Archivo *">
          <input type="file" accept=".pdf,.jpg,.jpeg,.png,.webp,application/pdf,image/jpeg,image/png,image/webp" onChange={event => selectFile(event.target.files?.[0])} />
        </FormField>
        {file && <div className="selected-document-file"><FileUp size={17}/><span><strong>{file.name}</strong><small>{(file.size / 1024).toFixed(0)} KB</small></span></div>}
        <FormField label="Tipo de documento">
          <select value={category} onChange={event => setCategory(event.target.value as ClinicalDocumentCategory)}>
            {categories.map(item => <option key={item}>{item}</option>)}
          </select>
        </FormField>
        <FormField label="Descripción (opcional)">
          <textarea rows={3} value={notes} onChange={event => setNotes(event.target.value)} placeholder="Descripción breve del estudio o documento..."/>
        </FormField>
        <p className="form-hint">Formatos permitidos: PDF, JPG, PNG y WEBP. Tamaño máximo: 15 MB. El archivo se guarda en almacenamiento privado.</p>
        {error && <p className="form-error" role="alert">{error}</p>}
      </div>
      <div className="modal-actions">
        <button className="btn secondary" onClick={onClose} disabled={saving}>Cancelar</button>
        <button className="btn primary" onClick={save} disabled={saving}><Paperclip size={16}/>{saving ? "Guardando..." : "Adjuntar archivo"}</button>
      </div>
    </Modal>
  );
}
