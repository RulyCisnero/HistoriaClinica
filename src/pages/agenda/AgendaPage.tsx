import { CalendarDays, ChevronLeft, ChevronRight, Plus } from "lucide-react";
import type { Appointment, AppointmentStatus, Identificador, Patient } from "../../types";
import { today } from "../../data/mockData";
import { diasEntre, rangoAgenda } from "../../utils/fechas";
import type { DiaSemana, HorarioMedico } from "../../services/agenda";
import { fullName, formatDate, patientById } from "../../utils/formatters";
import { PageTitle } from "../../components/shared/PageTitle";
import { StatusPill } from "../../components/shared/StatusPill";
import { EmptyState } from "../../components/shared/EmptyState";
export function AgendaPage({
  appointments,
  patients,
  horarios,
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
  horarios: HorarioMedico[];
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
  const diasSemana: Record<number, DiaSemana> = { 0: "DOMINGO", 1: "LUNES", 2: "MARTES", 3: "MIERCOLES", 4: "JUEVES", 5: "VIERNES", 6: "SABADO" };
  const diaActual = diasSemana[new Date(date + "T12:00:00Z").getUTCDay()];
  const franjasDelDia = horarios.filter(horario => horario.diaSemana === diaActual && horario.activo);
  const horariosDelDia = franjasDelDia.flatMap(franja => {
    const [horaInicio, minutoInicio] = franja.horaInicio.split(":").map(Number);
    const [horaFin, minutoFin] = franja.horaFin.split(":").map(Number);
    const inicio = horaInicio * 60 + minutoInicio;
    const fin = horaFin * 60 + minutoFin;
    const slots: string[] = [];
    for (let minuto = inicio; minuto + 30 <= fin; minuto += 30) {
      slots.push(`${String(Math.floor(minuto / 60)).padStart(2, "0")}:${String(minuto % 60).padStart(2, "0")}`);
    }
    return slots;
  });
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
            {franjasDelDia.length === 0 ? (
              <EmptyState icon={CalendarDays} title="Sin horario configurado" text="Configurá las franjas de atención de este día desde Configuración para habilitar reservas."/>
            ) : horariosDelDia.map(t => (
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
      {(a.status === "Pendiente" || a.status === "Confirmado") && <button className="text-action danger-action" onClick={() => onStatus(a.id, "Cancelado")}>Cancelar</button>}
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
