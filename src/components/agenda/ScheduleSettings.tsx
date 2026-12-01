import { useEffect, useState } from "react";
import { CalendarOff, Clock3, Plus, RefreshCw, ShieldCheck } from "lucide-react";
import { crearAusencia, crearHorario, listarHorarios, actualizarHorario, type DiaSemana, type HorarioMedico } from "../../services/agenda";
import { FormField } from "../shared/FormField";

const dias: { valor: DiaSemana; etiqueta: string }[] = [
  { valor: "LUNES", etiqueta: "Lunes" }, { valor: "MARTES", etiqueta: "Martes" },
  { valor: "MIERCOLES", etiqueta: "Miércoles" }, { valor: "JUEVES", etiqueta: "Jueves" },
  { valor: "VIERNES", etiqueta: "Viernes" }, { valor: "SABADO", etiqueta: "Sábado" },
  { valor: "DOMINGO", etiqueta: "Domingo" },
];
const etiquetaDia = (dia: DiaSemana) => dias.find(item => item.valor === dia)?.etiqueta ?? dia;

export function ScheduleSettings() {
  const [horarios, setHorarios] = useState<HorarioMedico[]>([]);
  const [cargando, setCargando] = useState(true);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState("");
  const [mensaje, setMensaje] = useState("");
  const [nuevo, setNuevo] = useState({ diaSemana: "LUNES" as DiaSemana, horaInicio: "09:00", horaFin: "13:00" });
  const [mostrarAusencia, setMostrarAusencia] = useState(false);
  const [ausencia, setAusencia] = useState({ fechaInicio: "", horaInicio: "09:00", fechaFin: "", horaFin: "13:00", motivo: "" });

  const cargar = async () => {
    setCargando(true); setError("");
    try { setHorarios(await listarHorarios()); }
    catch (fallo) { setError(fallo instanceof Error ? fallo.message : "No se pudieron cargar los horarios."); }
    finally { setCargando(false); }
  };
  useEffect(() => { void cargar(); }, []);

  const agregarHorario = async () => {
    if (nuevo.horaInicio >= nuevo.horaFin) { setError("La hora de finalización debe ser posterior al inicio."); return; }
    setGuardando(true); setError(""); setMensaje("");
    try {
      const creado = await crearHorario(nuevo);
      setHorarios(actuales => [...actuales, creado].sort((a,b) => dias.findIndex(d=>d.valor===a.diaSemana)-dias.findIndex(d=>d.valor===b.diaSemana) || a.horaInicio.localeCompare(b.horaInicio)));
      setMensaje("Franja horaria agregada.");
    } catch (fallo) { setError(fallo instanceof Error ? fallo.message : "No se pudo agregar el horario."); }
    finally { setGuardando(false); }
  };

  const cambiarActivo = async (horario: HorarioMedico) => {
    setGuardando(true); setError(""); setMensaje("");
    try {
      const actualizado = await actualizarHorario(horario.id, { activo: !horario.activo });
      setHorarios(actuales => actuales.map(item => item.id === actualizado.id ? actualizado : item));
      setMensaje(actualizado.activo ? "Horario habilitado." : "Horario deshabilitado.");
    } catch (fallo) { setError(fallo instanceof Error ? fallo.message : "No se pudo actualizar el horario."); }
    finally { setGuardando(false); }
  };

  const registrarAusencia = async () => {
    if (!ausencia.fechaInicio || !ausencia.fechaFin) { setError("Completá las fechas de inicio y finalización."); return; }
    const fechaInicio = `${ausencia.fechaInicio}T${ausencia.horaInicio}:00-03:00`;
    const fechaFin = `${ausencia.fechaFin}T${ausencia.horaFin}:00-03:00`;
    if (new Date(fechaFin) <= new Date(fechaInicio)) { setError("La finalización debe ser posterior al inicio."); return; }
    setGuardando(true); setError(""); setMensaje("");
    try {
      await crearAusencia({ fechaInicio, fechaFin, motivo: ausencia.motivo.trim() || undefined });
      setMostrarAusencia(false);
      setAusencia({ fechaInicio: "", horaInicio: "09:00", fechaFin: "", horaFin: "13:00", motivo: "" });
      setMensaje("Ausencia registrada. Los turnos que se superpongan serán rechazados.");
    } catch (fallo) { setError(fallo instanceof Error ? fallo.message : "No se pudo registrar la ausencia."); }
    finally { setGuardando(false); }
  };

  return <div className="schedule-management">
    <div className="schedule-management-heading"><div><strong>Franjas de atención</strong><span>Los turnos duran 30 minutos y solo se ofrecen dentro de estos horarios.</span></div><button className="icon-button" onClick={() => void cargar()} disabled={cargando || guardando} title="Actualizar horarios"><RefreshCw size={16}/></button></div>
    {cargando ? <p className="form-hint">Cargando disponibilidad...</p> : horarios.length === 0 ? <p className="form-hint">Todavía no configuraste horarios. Agregá al menos una franja para poder reservar turnos.</p> : <div className="schedule-list">{dias.map(dia => {
      const delDia = horarios.filter(item => item.diaSemana === dia.valor);
      if (!delDia.length) return null;
      return <div className="schedule-day" key={dia.valor}><strong>{dia.etiqueta}</strong><div>{delDia.map(horario => <div className="schedule-range" key={horario.id}><span><Clock3 size={14}/>{horario.horaInicio} a {horario.horaFin}</span><span className={horario.activo ? "schedule-active" : "schedule-inactive"}>{horario.activo ? "Activo" : "Inactivo"}</span><button className="text-action" disabled={guardando} onClick={() => void cambiarActivo(horario)}>{horario.activo ? "Deshabilitar" : "Habilitar"}</button></div>)}</div></div>;
    })}</div>}
    <div className="schedule-add-form"><strong>Agregar franja horaria</strong><div className="form-grid">
      <FormField label="Día"><select value={nuevo.diaSemana} onChange={e => setNuevo({...nuevo,diaSemana:e.target.value as DiaSemana})}>{dias.map(dia=><option key={dia.valor} value={dia.valor}>{dia.etiqueta}</option>)}</select></FormField>
      <FormField label="Desde"><input type="time" value={nuevo.horaInicio} onChange={e=>setNuevo({...nuevo,horaInicio:e.target.value})}/></FormField>
      <FormField label="Hasta"><input type="time" value={nuevo.horaFin} onChange={e=>setNuevo({...nuevo,horaFin:e.target.value})}/></FormField>
    </div><button className="btn primary" onClick={() => void agregarHorario()} disabled={guardando}><Plus size={15}/> Agregar horario</button></div>
    <div className="schedule-absence"><div><strong>Ausencias y bloqueos</strong><span>Bloqueá períodos para impedir nuevas reservas durante vacaciones o inasistencias.</span></div><button className="btn secondary" onClick={()=>setMostrarAusencia(value=>!value)}><CalendarOff size={15}/>{mostrarAusencia?"Cerrar":"Registrar ausencia"}</button></div>
    {mostrarAusencia && <div className="schedule-add-form"><div className="form-grid">
      <FormField label="Desde (fecha)"><input type="date" value={ausencia.fechaInicio} onChange={e=>setAusencia({...ausencia,fechaInicio:e.target.value})}/></FormField>
      <FormField label="Hora"><input type="time" value={ausencia.horaInicio} onChange={e=>setAusencia({...ausencia,horaInicio:e.target.value})}/></FormField>
      <FormField label="Hasta (fecha)"><input type="date" value={ausencia.fechaFin} onChange={e=>setAusencia({...ausencia,fechaFin:e.target.value})}/></FormField>
      <FormField label="Hora"><input type="time" value={ausencia.horaFin} onChange={e=>setAusencia({...ausencia,horaFin:e.target.value})}/></FormField>
    </div><FormField label="Motivo (opcional)"><input value={ausencia.motivo} onChange={e=>setAusencia({...ausencia,motivo:e.target.value})} placeholder="Vacaciones, congreso, licencia..."/></FormField><button className="btn primary" onClick={()=>void registrarAusencia()} disabled={guardando}>Guardar ausencia</button></div>}
    {error && <p className="form-error" role="alert">{error}</p>}
    {mensaje && <p className="form-success" role="status">{mensaje}</p>}
    <div className="notice info"><ShieldCheck size={17}/> Los horarios, ausencias y turnos son independientes para cada profesional.</div>
  </div>;
}
