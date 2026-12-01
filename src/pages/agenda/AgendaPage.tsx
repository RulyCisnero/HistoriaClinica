import { CalendarDays, ChevronLeft, ChevronRight, Plus } from "lucide-react";
import type { Appointment, AppointmentStatus, Identificador, Patient } from "../../types";
import { today } from "../../data/mockData";
import { diasEntre, rangoAgenda } from "../../utils/fechas";
import { fullName, formatDate, patientById } from "../../utils/formatters";
import { PageTitle } from "../../components/shared/PageTitle";
import { StatusPill } from "../../components/shared/StatusPill";
import { EmptyState } from "../../components/shared/EmptyState";
export function AgendaPage({
  appointments,
  patients,
  date,
  setDate,
  view,
  setView,
  onNew,
  onPatient,
  onStatus,
  onStart,
  onReprogram,
}: {
  appointments: Appointment[];
  patients: Patient[];
  date: string;
  setDate: (s: string) => void;
  view: "Día" | "Semana" | "Mes";
  setView: (s: "Día" | "Semana" | "Mes") => void;
  onNew: () => void;
  onPatient: (id: Identificador) => void;
  onStatus: (id: Identificador, s: AppointmentStatus) => void;
  onStart: (id: Identificador, appointmentId?: Identificador) => void;
  onReprogram: (turno: Appointment) => void;
}) {
  const rango = rangoAgenda(date, view);
  const dias = diasEntre(rango.desde, rango.hasta);
  const espaciosMes = (new Date(rango.desde + "T12:00:00Z").getUTCDay() + 6) % 7;
  const shift = (n: number) => {
    const d = new Date(date + "T12:00:00");
    if (view === "Mes") {
      d.setDate(1);
      d.setMonth(d.getMonth() + (n < 0 ? -1 : 1));
    } else {
      d.setDate(d.getDate() + n);
    }
    setDate(d.toISOString().slice(0, 10));
  };
  return (
    <>
      <PageTitle
        eyebrow="ORGANIZACIÓN"
        title="Agenda"
        description="Gestioná los turnos y la disponibilidad de tu consultorio."
        action={
          <button className="btn primary" onClick={onNew}>
            <Plus size={16} /> Nuevo turno
          </button>
        }
      />
      <div className="panel agenda-page-panel">
        <div className="agenda-toolbar">
          <div className="date-navigation">
            <button
              className="icon-button"
              onClick={() => shift(view === "Mes" ? -30 : view === "Semana" ? -7 : -1)}
            >
              <ChevronLeft size={18} />
            </button>
            <strong>
              {view === "Día"
                ? formatDate(date)
                : view === "Semana"
                  ? `${formatDate(rango.desde)} – ${formatDate(rango.hasta)}`
                  : new Date(date + "T12:00:00").toLocaleDateString("es-AR", { month: "long", year: "numeric" })}
            </strong>
            <button
              className="icon-button"
              onClick={() => shift(view === "Mes" ? 30 : view === "Semana" ? 7 : 1)}
            >
              <ChevronRight size={18} />
            </button>
            <button className="btn secondary small-btn" onClick={() => setDate(today)}>
              Hoy
            </button>
          </div>
          <div className="segmented">
            {(["Día", "Semana", "Mes"] as const).map((v) => (
              <button key={v} className={view === v ? "selected" : ""} onClick={() => setView(v)}>
                {v}
              </button>
            ))}
          </div>
        </div>
        {view === "Día" ? (
          <div className="day-agenda">
            {Array.from({ length: 12 }, (_, i) =>
              `${String(8 + Math.floor(i / 2)).padStart(2, "0")}:${i % 2 === 0 ? "00" : "30"}`,
            ).map(t => (
              <div className="day-slot" key={t}>
                <span>{t}</span>
                <div>
                  {appointments.filter(a => a.time === t).map(a => (
                    <AgendaCard key={a.id} a={a} patient={patientById(patients, a.patientId)}
                      onPatient={onPatient} onStatus={onStatus} onStart={onStart} onReprogram={onReprogram}/>
                  ))}
                </div>
              </div>
            ))}
            {appointments.length === 0 && <EmptyState icon={CalendarDays} title="No hay turnos para este día" text="Probá otra fecha o agregá un turno dentro de tus horarios configurados."/>}
          </div>
        ) : view === "Semana" ? (
          <div className="week-agenda-grid">
            {dias.map(dia => {
              const turnosDia = appointments.filter(a => a.date === dia);
              return <section className="week-day-column" key={dia}>
                <header><strong>{new Date(dia + "T12:00:00").toLocaleDateString("es-AR", { weekday: "short" })}</strong><span>{new Date(dia + "T12:00:00").toLocaleDateString("es-AR", { day: "2-digit", month: "short" })}</span></header>
                {turnosDia.length === 0 ? <small className="week-empty">Sin turnos</small> : turnosDia.map(a => (
                  <AgendaCard key={a.id} a={a} patient={patientById(patients, a.patientId)}
                    onPatient={onPatient} onStatus={onStatus} onStart={onStart} onReprogram={onReprogram}/>
                ))}
              </section>;
            })}
          </div>
        ) : (
          <div className="month-agenda-grid">
            {Array.from({ length: espaciosMes }, (_, index) => <div className="month-day-empty" key={`vacio-${index}`}/>)}
            {dias.map(dia => {
              const turnosDia = appointments.filter(a => a.date === dia);
              return <section className="month-day-cell" key={dia}>
                <strong>{Number(dia.slice(-2))}</strong>
                {turnosDia.slice(0, 3).map(a => {
                  const paciente = patientById(patients, a.patientId);
                  return <button className="month-event" key={a.id} onClick={() => onPatient(paciente.id)} title={`${a.time} · ${fullName(paciente)}`}>
                    <span>{a.time}</span> {paciente.lastName}
                  </button>;
                })}
                {turnosDia.length > 3 && <small>+{turnosDia.length - 3} más</small>}
              </section>;
            })}
          </div>
        )}
      </div>
    </>
  );
}
export function AgendaCard({
  a,
  patient,
  onPatient,
  onStatus,
  onStart,
  onReprogram,
}: {
  a: Appointment;
  patient: Patient;
  onPatient: (id: Identificador) => void;
  onStatus: (id: Identificador, s: AppointmentStatus) => void;
  onStart: (id: Identificador, appointmentId?: Identificador) => void;
  onReprogram: (turno: Appointment) => void;
}) {
  return (
    <div className="agenda-card">
      <div className="agenda-card-main">
        <strong>
          {a.time} · {fullName(patient)}
        </strong>
        <span>{a.reason || "Consulta"}</span>
      </div>
      <StatusPill status={a.status} />
      {(a.status === "Pendiente" || a.status === "Confirmado") && <button className="text-action" onClick={() => onReprogram(a)}>Reprogramar</button>}
      <button className="text-action" onClick={() => onPatient(patient.id)}>
        Ficha
      </button>
      {a.status === "Pendiente" ? (
        <button className="mini-action" onClick={() => onStatus(a.id, "Confirmado")}>
          Confirmar
        </button>
      ) : a.status === "Confirmado" ? (
        <button className="mini-action" onClick={() => onStart(patient.id, a.id)}>
          Iniciar consulta
        </button>
      ) : null}
    </div>
  );
}
