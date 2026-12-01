import { Eye } from "lucide-react";
import type { Appointment, AppointmentStatus, Identificador, Patient } from "../../types";
import { fullName, initials } from "../../utils/formatters";
import { StatusPill } from "./StatusPill";
export function AppointmentRow({
  appointment: a,
  patient,
  onPatient,
  onStatus,
  onStart,
}: {
  appointment: Appointment;
  patient: Patient;
  onPatient: (id: Identificador) => void;
  onStatus: (id: Identificador, s: AppointmentStatus) => void;
  onStart: (id: Identificador, appointmentId?: Identificador) => void;
}) {
  return (
    <div className="appointment-row">
      <div className="appointment-time">
        <strong>{a.time}</strong>
        <span>{a.time === "08:30" ? "30 min" : "30 min"}</span>
      </div>
      <div className="time-line">
        <i />
      </div>
      <div className="appointment-person">
        <button className="patient-name-button" onClick={() => onPatient(patient.id)}>
          <div className="avatar patient-avatar">{initials(patient)}</div>
          <span>
            <strong>{fullName(patient)}</strong>
            <small>{a.reason || "Consulta médica"}</small>
          </span>
        </button>
      </div>
      <div className="appointment-actions">
        <StatusPill status={a.status} />
        <div className="row-menu">
          {a.status === "Pendiente" ? (
            <button className="mini-action" onClick={() => onStatus(a.id, "Confirmado")}>
              Confirmar
            </button>
          ) : a.status === "Confirmado" ? (
            <button className="mini-action" onClick={() => onStart(patient.id, a.id)}>
              Iniciar consulta
            </button>
          ) : (
            <button className="icon-button" onClick={() => onPatient(patient.id)}>
              <Eye size={16} />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
