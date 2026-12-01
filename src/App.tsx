import { CalendarCheck, CalendarDays, Check, CheckCircle2, ChevronRight, Eye, HeartPulse, LockKeyhole, Menu, Plus, Save, ShieldCheck, X, AlertCircle, Bell } from "lucide-react";
import type { Appointment, AppointmentStatus, ClinicalDocument, ClinicalDocumentCategory, Consultation, Identificador, Patient, Section, Specialty } from "./types";
import { fechaActualArgentina, fechaHoraArgentina, rangoAgenda } from "./utils/fechas";
import { fullName, formatDate, patientById } from "./utils/formatters";
import { navItems } from "./data/navigation";
import { DashboardPage } from "./pages/dashboard/DashboardPage";
import { AgendaPage } from "./pages/agenda/AgendaPage";
import { PatientsPage, PatientProfile } from "./pages/patients/PatientsPage";
import { ConsultationsPage, consultationFields, ConsultationEditor, ConsultationReadOnly } from "./pages/consultations/ConsultationsPage";
import { DocumentsPage } from "./pages/documents/DocumentsPage";
import { DocumentUploadModal } from "./components/documents/DocumentUploadModal";
import { DocumentList } from "./components/documents/DocumentList";
import { SettingsPage } from "./pages/settings/SettingsPage";
import { LoginPage } from "./pages/auth/LoginPage";
import { Modal } from "./components/shared/Modal";
import { FormField } from "./components/shared/FormField";
import { useEffect, useMemo, useState } from "react";
import { cerrarSesion, obtenerSesion, type UsuarioAutenticado } from "./services/autenticacion";
import { listarPacientes, obtenerPaciente, crearPaciente as crearPacienteApi, actualizarPaciente as actualizarPacienteApi, crearAntecedente as crearAntecedenteApi, actualizarAntecedente as actualizarAntecedenteApi, crearCobertura as crearCoberturaApi, finalizarCobertura as finalizarCoberturaApi } from "./services/pacientes";
import { listarDocumentos, subirDocumento } from "./services/documentos";
import { listarConsultasPaciente, crearConsulta as crearConsultaApi, obtenerConsulta as obtenerConsultaApi, guardarConsulta as guardarConsultaApi, finalizarConsulta as finalizarConsultaApi, rectificarConsulta as rectificarConsultaApi } from "./services/consultas";
import { consultarAgenda, crearTurno as crearTurnoApi, cambiarEstadoTurno as cambiarEstadoTurnoApi, reprogramarTurno as reprogramarTurnoApi, type HorarioMedico } from "./services/agenda";

const today = fechaActualArgentina();

export default function App() {
  const [specialty, setSpecialty] = useState<Specialty>("Urología");
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [usuario, setUsuario] = useState<UsuarioAutenticado | null>(null);
  const [verificandoSesion, setVerificandoSesion] = useState(true);
  const [section, setSection] = useState<Section>("Inicio");
  const [mobileNav, setMobileNav] = useState(false);
  const [patientsBySpecialty, setPatientsBySpecialty] = useState<Record<Specialty, Patient[]>>({ Urología: [], Reumatología: [] });
  const [appointmentsBySpecialty, setAppointmentsBySpecialty] = useState<Record<Specialty, Appointment[]>>({ Urología: [], Reumatología: [] });
  const [horariosBySpecialty, setHorariosBySpecialty] = useState<Record<Specialty, HorarioMedico[]>>({ Urología: [], Reumatología: [] });
  const [consultationsBySpecialty, setConsultationsBySpecialty] = useState<Record<Specialty, Consultation[]>>({ Urología: [], Reumatología: [] });
  const [documentsBySpecialty, setDocumentsBySpecialty] = useState<Record<Specialty, ClinicalDocument[]>>({ Urología: [], Reumatología: [] });
  const patients = patientsBySpecialty[specialty];
  const appointments = appointmentsBySpecialty[specialty];
  const horarios = horariosBySpecialty[specialty];
  const consultations = consultationsBySpecialty[specialty];
  const documents = documentsBySpecialty[specialty];
  const setPatients = (update: Patient[] | ((current: Patient[]) => Patient[])) => setPatientsBySpecialty(current => ({ ...current, [specialty]: typeof update === "function" ? update(current[specialty]) : update }));
  const setAppointments = (update: Appointment[] | ((current: Appointment[]) => Appointment[])) => setAppointmentsBySpecialty(current => ({ ...current, [specialty]: typeof update === "function" ? update(current[specialty]) : update }));
  const setConsultations = (update: Consultation[] | ((current: Consultation[]) => Consultation[])) => setConsultationsBySpecialty(current => ({ ...current, [specialty]: typeof update === "function" ? update(current[specialty]) : update }));
  const setDocuments = (update: ClinicalDocument[] | ((current: ClinicalDocument[]) => ClinicalDocument[])) => setDocumentsBySpecialty(current => ({ ...current, [specialty]: typeof update === "function" ? update(current[specialty]) : update }));
  const [selectedPatient, setSelectedPatient] = useState<string | number | null>(null);
  const [cargandoPacientes, setCargandoPacientes] = useState(false);
  const [errorPacientes, setErrorPacientes] = useState("");
  const [patientTab, setPatientTab] = useState<"Resumen" | "Historia clínica" | "Antecedentes" | "Documentos">("Resumen");
  const [search, setSearch] = useState("");
  const [showPatientForm, setShowPatientForm] = useState(false) 
  const [showCoverageForm, setShowCoverageForm] = useState(false);
  const [showEditPatientForm, setShowEditPatientForm] = useState(false);
  const [showAntecedentForm, setShowAntecedentForm] = useState(false);
  const [antecedentEditingId, setAntecedentEditingId] = useState<string | null>(null);
  const [editPatientDraft, setEditPatientDraft] = useState({ firstName: "", lastName: "", birth: "", phone: "", email: "" });
  const [antecedentDraft, setAntecedentDraft] = useState({ category: "PERSONAL" as "PERSONAL" | "FAMILIAR" | "ALERGIA" | "MEDICACION_HABITUAL" | "OTRO", description: "", startDate: "", endDate: "" });
  const [coverageDraft, setCoverageDraft] = useState({ provider: "", plan: "", memberNumber: "", validFrom: today });
  const [showAppointmentForm, setShowAppointmentForm] = useState(false);
  const [turnoAReprogramar, setTurnoAReprogramar] = useState<Appointment | null>(null);
  const [reprogramacionDraft, setReprogramacionDraft] = useState({ fecha: today, hora: "09:00", motivo: "" });
  const [showConsultationPatientPicker, setShowConsultationPatientPicker] = useState(false);
  const [consultationPatientSearch, setConsultationPatientSearch] = useState("");
  const [showConsultation, setShowConsultation] = useState(false);
  const [activeConsultation, setActiveConsultation] = useState<Consultation | null>(null);
  const [preview, setPreview] = useState(false);
  const [rectify, setRectify] = useState<Consultation | null>(null);
  const [rectificationDraft, setRectificationDraft] = useState({ motivo: "", contenido: "" });
  const [cargandoConsultas, setCargandoConsultas] = useState(false);
  const [toast, setToast] = useState("");
  const [agendaView, setAgendaView] = useState<"Día" | "Semana" | "Mes">("Día");
  const [agendaDate, setAgendaDate] = useState(today);
  const [patientDraft, setPatientDraft] = useState({ dni: "", firstName: "", lastName: "", birth: "", phone: "", email: "", insuranceProvider: "", insurancePlan: "", memberNumber: "" });
  const [appointmentDraft, setAppointmentDraft] = useState({ patientId: "", date: today, time: "13:00", reason: "" });
  const [documentSearch, setDocumentSearch] = useState("");
  const [showDocumentUpload, setShowDocumentUpload] = useState(false);
  const [documentPatientId, setDocumentPatientId] = useState<string | number | undefined>(undefined);
  const [cargandoFicha, setCargandoFicha] = useState(false);

  useEffect(() => {
    const manejarSesionExpirada = () => {
      setUsuario(null);
      setIsAuthenticated(false);
      setPatientsBySpecialty({ Urología: [], Reumatología: [] });
      setAppointmentsBySpecialty({ Urología: [], Reumatología: [] });
      setHorariosBySpecialty({ Urología: [], Reumatología: [] });
      setConsultationsBySpecialty({ Urología: [], Reumatología: [] });
      setDocumentsBySpecialty({ Urología: [], Reumatología: [] });
      setSelectedPatient(null);
      setShowConsultation(false);
      setActiveConsultation(null);
      setSection("Inicio");
    };
    window.addEventListener("sesion-expirada", manejarSesionExpirada);
    return () => window.removeEventListener("sesion-expirada", manejarSesionExpirada);
  }, []);

  useEffect(() => {
    let vigente = true;
    obtenerSesion()
      .then(({ usuario: usuarioActual }) => {
        if (!vigente) return;
        setUsuario(usuarioActual);
        setSpecialty(usuarioActual.especialidad === "UROLOGIA" ? "Urología" : "Reumatología");
        setIsAuthenticated(true);
      })
      .catch(() => {
        if (vigente) {
          setUsuario(null);
          setIsAuthenticated(false);
        }
      })
      .finally(() => {
        if (vigente) setVerificandoSesion(false);
      });
    return () => { vigente = false; };
  }, []);

  useEffect(() => {
    if (!isAuthenticated || !usuario) return;
    const controlador = new AbortController();
    const temporizador = window.setTimeout(() => {
      setCargandoPacientes(true);
      setErrorPacientes("");
      listarPacientes(search, controlador.signal)
        .then(({ pacientes }) => setPatientsBySpecialty(current => ({ ...current, [specialty]: pacientes })))
        .catch((error: unknown) => {
          if (controlador.signal.aborted) return;
          setErrorPacientes(error instanceof Error ? error.message : "No se pudieron cargar los pacientes.");
        })
        .finally(() => { if (!controlador.signal.aborted) setCargandoPacientes(false); });
    }, 250);
    return () => {
      window.clearTimeout(temporizador);
      controlador.abort();
    };
  }, [isAuthenticated, usuario?.id, specialty, search]);

  useEffect(() => {
    if (!selectedPatient || typeof selectedPatient !== "string" || !isAuthenticated) return;
    let vigente = true;
    setCargandoFicha(true);
    obtenerPaciente(selectedPatient)
      .then(paciente => {
        if (vigente) setPatientsBySpecialty(current => ({
          ...current,
          [specialty]: current[specialty].map(item => item.id === paciente.id ? paciente : item),
        }));
      })
      .catch(error => { if (vigente) notify(error instanceof Error ? error.message : "No se pudo cargar la ficha."); })
      .finally(() => { if (vigente) setCargandoFicha(false); });
    return () => { vigente = false; };
  }, [selectedPatient, isAuthenticated, specialty]);

  useEffect(() => {
    if (!isAuthenticated || section !== "Documentos" || patients.length === 0) return;
    let vigente = true;
    Promise.all(patients.map(paciente => listarDocumentos(String(paciente.id))))
      .then(listados => {
        if (vigente) setDocumentsBySpecialty(current => ({ ...current, [specialty]: listados.flat() }));
      })
      .catch(error => { if (vigente) notify(error instanceof Error ? error.message : "No se pudieron cargar los documentos."); });
    return () => { vigente = false; };
  }, [isAuthenticated, section, specialty, patients]);

  useEffect(() => {
    if (!isAuthenticated || !selectedPatient || typeof selectedPatient !== "string") return;
    let vigente = true;
    listarDocumentos(selectedPatient)
      .then(listado => {
        if (vigente) setDocumentsBySpecialty(current => ({
          ...current,
          [specialty]: [...listado, ...current[specialty].filter(item => item.patientId !== selectedPatient)],
        }));
      })
      .catch(error => { if (vigente) notify(error instanceof Error ? error.message : "No se pudieron cargar los documentos del paciente."); });
    return () => { vigente = false; };
  }, [isAuthenticated, selectedPatient, specialty]);

  useEffect(() => {
    if (!isAuthenticated || !usuario || (section !== "Inicio" && section !== "Agenda")) return;
    let vigente = true;
    const rango = section === "Inicio"
      ? { desde: today, hasta: today }
      : rangoAgenda(agendaDate, agendaView);
    consultarAgenda(rango.desde, rango.hasta)
      .then(({ turnos, horarios }) => {
        if (vigente) {
          setAppointmentsBySpecialty(current => ({ ...current, [specialty]: turnos }));
          setHorariosBySpecialty(current => ({ ...current, [specialty]: horarios }));
        }
      })
      .catch(error => { if (vigente) notify(error instanceof Error ? error.message : "No se pudo cargar la agenda."); });
    return () => { vigente = false; };
  }, [isAuthenticated, usuario?.id, section, specialty, agendaDate, agendaView]);

  useEffect(() => {
    if (!isAuthenticated || !usuario) return;
    if (section !== "Consultas" && !selectedPatient) return;
    const pacientesObjetivo = selectedPatient
      ? patients.filter(paciente => paciente.id === selectedPatient)
      : patients;
    if (pacientesObjetivo.length === 0) return;
    let vigente = true;
    setCargandoConsultas(true);
    Promise.all(pacientesObjetivo.filter(paciente => typeof paciente.id === "string")
      .map(paciente => listarConsultasPaciente(String(paciente.id))))
      .then(listados => {
        if (!vigente) return;
        const recibidas = listados.flat();
        setConsultationsBySpecialty(current => {
          const idsPacientes = new Set(pacientesObjetivo.map(paciente => paciente.id));
          const conservadas = current[specialty].filter(consulta => !idsPacientes.has(consulta.patientId));
          return { ...current, [specialty]: [...conservadas, ...recibidas] };
        });
      })
      .catch(error => { if (vigente) notify(error instanceof Error ? error.message : "No se pudieron cargar las consultas."); })
      .finally(() => { if (vigente) setCargandoConsultas(false); });
    return () => { vigente = false; };
  }, [isAuthenticated, usuario?.id, section, selectedPatient, specialty, patients]);

  const doctor = {
    name: usuario ? `${usuario.nombre} ${usuario.apellido}` : "",
    role: specialty === "Urología" ? "Especialista en Urología" : "Especialista en Reumatología",
    initials: usuario ? `${usuario.nombre.charAt(0)}${usuario.apellido.charAt(0)}`.toUpperCase() : "",
    color: specialty === "Urología" ? "blue" : "violet",
  };
  const visiblePatients = useMemo(() => patients.filter(p =>
    `${p.dni} ${p.firstName} ${p.lastName}`.toLowerCase().includes(search.toLowerCase())
  ), [patients, search]);
  const visibleAppointments = appointments.filter(a => (agendaView !== "Día" || a.date === agendaDate) && a.status !== "Cancelado").sort((a, b) => a.date.localeCompare(b.date) || a.time.localeCompare(b.time));
  const selected = selectedPatient ? patients.find(p => p.id === selectedPatient) : null;
  const todayAppointments = appointments.filter(a => a.date === today && a.status !== "Cancelado");
  const pending = todayAppointments.filter(a => a.status === "Pendiente").length;
  const drafts = consultations.filter(c => c.status === "Borrador").length;

  const notify = (message: string) => { setToast(message); window.setTimeout(() => setToast(""), 2600); };
  const go = (target: Section) => { setSection(target); setSelectedPatient(null); setMobileNav(false); };
  const openDocumentUpload = (patientId?: string | number) => { setDocumentPatientId(patientId); setShowDocumentUpload(true); };
  const addClinicalDocument = async (datos: { pacienteId: string; consultaId?: string; categoria: ClinicalDocumentCategory; descripcion: string; archivo: File }) => {
    await subirDocumento({
      pacienteId: datos.pacienteId,
      ...(datos.consultaId ? { consultaId: datos.consultaId } : {}),
      categoria: datos.categoria,
      descripcion: datos.descripcion,
      archivo: datos.archivo,
    });
    const listado = await listarDocumentos(datos.pacienteId);
    setDocumentsBySpecialty(current => ({
      ...current,
      [specialty]: [...listado, ...current[specialty].filter(item => item.patientId !== datos.pacienteId)],
    }));
    setShowDocumentUpload(false);
    setDocumentPatientId(undefined);
    notify("Documento guardado en el almacenamiento privado.");
  };
  const updateAppointment = async (id: Identificador, status: AppointmentStatus) => {
    const motivo = status === "Cancelado" ? window.prompt("Motivo de cancelación (opcional):") : undefined;
    if (motivo === null) return;
    try {
      const turno = await cambiarEstadoTurnoApi(String(id), status, motivo?.trim() || undefined);
      setAppointments(items => items.map(item => item.id === turno.id ? turno : item));
      notify(`Turno actualizado: ${status.toLowerCase()}.`);
    } catch (error) {
      notify(error instanceof Error ? error.message : "No se pudo actualizar el turno.");
    }
  };
  const openConsultation = async (patientId: Identificador, appointmentId?: Identificador) => {
    const patient = patients.find(p => p.id === patientId);
    if (!patient) { notify("No se encontró el paciente seleccionado."); return; }
    try {
      const pacienteCompleto = typeof patient.id === "string"
        ? await obtenerPaciente(patient.id)
        : patient;
      setPatientsBySpecialty(current => ({
        ...current,
        [specialty]: current[specialty].map(item => item.id === pacienteCompleto.id ? pacienteCompleto : item),
      }));
      const historial = await listarConsultasPaciente(String(pacienteCompleto.id));
      const coberturaActiva = pacienteCompleto.insuranceCoverages?.find(c => c.status === "Activa");
      const consulta = await crearConsultaApi(
        String(pacienteCompleto.id),
        coberturaActiva ? String(coberturaActiva.id) : undefined,
        appointmentId ? String(appointmentId) : undefined,
      );
      setConsultationsBySpecialty(current => ({
        ...current,
        [specialty]: [...historial.filter(item => item.id !== consulta.id), consulta, ...current[specialty].filter(item => item.patientId !== pacienteCompleto.id)],
      }));
      setActiveConsultation(consulta);
      setShowConsultation(true);
      setPreview(false);

    } catch (error) {
      notify(error instanceof Error ? error.message : "No se pudo iniciar la consulta.");
    }
  };
  const saveDraft = async () => {
    if (!activeConsultation) return;
    try {
      const guardada = await guardarConsultaApi(activeConsultation);
      setConsultations(items => [guardada, ...items.filter(c => c.id !== guardada.id)]);
      setShowConsultation(false);
      setActiveConsultation(null);
      notify("Borrador guardado en la historia clínica.");
    } catch (error) {
      notify(error instanceof Error ? error.message : "No se pudo guardar el borrador.");
    }
  };
  const finalizeConsultation = async () => {
    if (!activeConsultation || typeof activeConsultation.id !== "string") return;
    try {
      await guardarConsultaApi(activeConsultation);
      const finalizada = await finalizarConsultaApi(activeConsultation.id);
      setConsultations(items => [finalizada, ...items.filter(c => c.id !== finalizada.id)]);
      let mensaje = "Evolución finalizada y bloqueada para edición.";
      if (finalizada.appointmentId) {
        try {
          const turno = await cambiarEstadoTurnoApi(String(finalizada.appointmentId), "Atendido");
          setAppointments(items => items.map(item => item.id === turno.id ? turno : item));
        } catch {
          mensaje = "La evolución se finalizó. El turno conserva su estado porque todavía no puede marcarse como atendido.";
        }
      }
      setShowConsultation(false);
      setPreview(false);
      setActiveConsultation(null);
      notify(mensaje);
    } catch (error) {
      notify(error instanceof Error ? error.message : "No se pudo finalizar la consulta.");
    }
  };
  const addPatient = async () => {
    if (!patientDraft.dni.trim() || !patientDraft.firstName.trim() || !patientDraft.lastName.trim() || !patientDraft.birth) {
      notify("Completá DNI, nombre, apellido y fecha de nacimiento.");
      return;
    }
    const { insuranceProvider, insurancePlan, memberNumber, ...datos } = patientDraft;
    if ((insuranceProvider.trim() || insurancePlan.trim() || memberNumber.trim()) && (!insuranceProvider.trim() || !memberNumber.trim())) {
      notify("Para registrar una cobertura, completá obra social/prepaga y número de asociado.");
      return;
    }
    try {
      const creado = await crearPacienteApi({
        dni: datos.dni, nombre: datos.firstName, apellido: datos.lastName,
        fechaNacimiento: datos.birth, telefono: datos.phone.trim() || undefined,
        email: datos.email.trim() || undefined,
      });
      setPatientsBySpecialty(current => ({ ...current, [specialty]: [creado, ...current[specialty]] }));
      setShowPatientForm(false);
      setPatientDraft({ dni: "", firstName: "", lastName: "", birth: "", phone: "", email: "", insuranceProvider: "", insurancePlan: "", memberNumber: "" });
      setSelectedPatient(creado.id);
      setPatientTab("Resumen");

      if (insuranceProvider.trim() && memberNumber.trim()) {
        try {
          const pacienteConCobertura = await crearCoberturaApi(String(creado.id), {
            prestador: insuranceProvider.trim(),
            plan: insurancePlan.trim() || undefined,
            numeroAfiliado: memberNumber.trim(),
            vigenteDesde: today,
          });
          setPatientsBySpecialty(current => ({ ...current, [specialty]: current[specialty].map(item => item.id === pacienteConCobertura.id ? pacienteConCobertura : item) }));
          notify("Paciente y cobertura registrados correctamente.");
        } catch (error) {
          notify(`El paciente se creó, pero la cobertura no pudo registrarse: ${error instanceof Error ? error.message : "error desconocido"}`);
        }
      } else {
        notify("Paciente registrado correctamente.");
      }
    } catch (error) {
      notify(error instanceof Error ? error.message : "No se pudo guardar el paciente.");
    }
  };
  const addCoverage = async () => {
    if (!selected) return;
    if (!coverageDraft.provider.trim() || !coverageDraft.memberNumber.trim() || !coverageDraft.validFrom) {
      notify("Completá prestador, número de asociado y fecha de inicio.");
      return;
    }
    try {
      const paciente = await crearCoberturaApi(String(selected.id), {
        prestador: coverageDraft.provider.trim(), plan: coverageDraft.plan.trim() || undefined,
        numeroAfiliado: coverageDraft.memberNumber.trim(), vigenteDesde: coverageDraft.validFrom,
      });
      setPatientsBySpecialty(current => ({ ...current, [specialty]: current[specialty].map(item => item.id === paciente.id ? paciente : item) }));
      setShowCoverageForm(false);
      setCoverageDraft({ provider: "", plan: "", memberNumber: "", validFrom: today });
      notify("Cobertura registrada correctamente.");
    } catch (error) {
      notify(error instanceof Error ? error.message : "No se pudo registrar la cobertura.");
    }
  };

  const abrirEdicionPaciente = () => {
    if (!selected) return;
    setEditPatientDraft({
      firstName: selected.firstName,
      lastName: selected.lastName,
      birth: selected.birth,
      phone: selected.phone,
      email: selected.email,
    });
    setShowEditPatientForm(true);
  };

  const guardarEdicionPaciente = async () => {
    if (!selected) return;
    try {
      const paciente = await actualizarPacienteApi(String(selected.id), {
        nombre: editPatientDraft.firstName.trim(),
        apellido: editPatientDraft.lastName.trim(),
        fechaNacimiento: editPatientDraft.birth || null,
        telefono: editPatientDraft.phone.trim() || null,
        email: editPatientDraft.email.trim() || null,
      });
      setPatientsBySpecialty(current => ({ ...current, [specialty]: current[specialty].map(item => item.id === paciente.id ? paciente : item) }));
      setShowEditPatientForm(false);
      notify("Datos del paciente actualizados.");
    } catch (error) {
      notify(error instanceof Error ? error.message : "No se pudieron actualizar los datos.");
    }
  };

  const guardarAntecedente = async () => {
    if (!selected || antecedentDraft.description.trim().length < 2) {
      notify("Ingresá una descripción de al menos dos caracteres.");
      return;
    }
    try {
      const datos = {
        categoria: antecedentDraft.category,
        descripcion: antecedentDraft.description.trim(),
        fechaInicio: antecedentDraft.startDate || null,
        fechaFin: antecedentDraft.endDate || null,
      };
      const paciente = antecedentEditingId
        ? await actualizarAntecedenteApi(String(selected.id), antecedentEditingId, datos)
        : await crearAntecedenteApi(String(selected.id), datos);
      setPatientsBySpecialty(current => ({ ...current, [specialty]: current[specialty].map(item => item.id === paciente.id ? paciente : item) }));
      setAntecedentDraft({ category: "PERSONAL", description: "", startDate: "", endDate: "" });
      setAntecedentEditingId(null);
      setShowAntecedentForm(false);
      notify(antecedentEditingId ? "Antecedente actualizado." : "Antecedente incorporado a la ficha.");
    } catch (error) {
      notify(error instanceof Error ? error.message : "No se pudo guardar el antecedente.");
    }
  };

  const abrirEdicionAntecedente = (antecedenteId: string) => {
    const antecedente = selected?.antecedentes?.find(item => item.id === antecedenteId);
    if (!antecedente) return;
    setAntecedentEditingId(antecedente.id);
    setAntecedentDraft({
      category: antecedente.category,
      description: antecedente.description,
      startDate: antecedente.startDate,
      endDate: antecedente.endDate,
    });
    setShowAntecedentForm(true);
  };

  const cambiarEstadoAntecedente = async (antecedenteId: string, activo: boolean) => {
    if (!selected) return;
    try {
      const paciente = await actualizarAntecedenteApi(String(selected.id), antecedenteId, { activo });
      setPatientsBySpecialty(current => ({ ...current, [specialty]: current[specialty].map(item => item.id === paciente.id ? paciente : item) }));
      notify(activo ? "Antecedente reactivado." : "Antecedente desactivado.");
    } catch (error) {
      notify(error instanceof Error ? error.message : "No se pudo actualizar el antecedente.");
    }
  };

  const finalizarCoberturaActual = async (coberturaId: string | number) => {
    if (!selected) return;
    const vigenteHasta = window.prompt("Fecha de finalización (AAAA-MM-DD):", today);
    if (!vigenteHasta) return;
    try {
      const paciente = await finalizarCoberturaApi(String(selected.id), String(coberturaId), vigenteHasta);
      setPatientsBySpecialty(current => ({ ...current, [specialty]: current[specialty].map(item => item.id === paciente.id ? paciente : item) }));
      notify("Cobertura finalizada. El historial se conservó.");
    } catch (error) {
      notify(error instanceof Error ? error.message : "No se pudo finalizar la cobertura.");
    }
  };

  const handleLogout = async () => {
    try {
      await cerrarSesion();
    } catch {
      // La sesión local se limpia aunque el servidor no responda.
    } finally {
      setUsuario(null);
      setPatientsBySpecialty({ Urología: [], Reumatología: [] });
      setAppointmentsBySpecialty({ Urología: [], Reumatología: [] });
      setHorariosBySpecialty({ Urología: [], Reumatología: [] });
      setConsultationsBySpecialty({ Urología: [], Reumatología: [] });
      setDocumentsBySpecialty({ Urología: [], Reumatología: [] });
      setSearch("");
      setDocumentSearch("");
      setIsAuthenticated(false);
      setSelectedPatient(null);
      setShowConsultation(false);
      setActiveConsultation(null);
      setShowDocumentUpload(false);
      setShowAppointmentForm(false);
      setShowPatientForm(false);
      setSection("Inicio");
      setMobileNav(false);
    }
  };

  const abrirReprogramacion = (turno: Appointment) => {
    setTurnoAReprogramar(turno);
    setReprogramacionDraft({ fecha: turno.date, hora: turno.time, motivo: "" });
  };

  const guardarReprogramacion = async () => {
    if (!turnoAReprogramar || typeof turnoAReprogramar.id !== "string") return;
    try {
      const actualizado = await reprogramarTurnoApi(
        turnoAReprogramar.id,
        reprogramacionDraft.fecha,
        reprogramacionDraft.hora,
        reprogramacionDraft.motivo,
      );
      setAppointments(items => items.map(item => item.id === actualizado.id ? actualizado : item));
      setTurnoAReprogramar(null);
      notify("Turno reprogramado. El cambio quedó registrado en su historial.");
    } catch (error) {
      notify(error instanceof Error ? error.message : "No se pudo reprogramar el turno.");
    }
  };

  const addAppointment = async () => {
    const pacienteId = appointmentDraft.patientId;
    if (!pacienteId || !appointmentDraft.date || !appointmentDraft.time) {
      notify("Seleccioná paciente, fecha y horario.");
      return;
    }
    try {
      const turno = await crearTurnoApi({
        pacienteId,
        fecha: appointmentDraft.date,
        hora: appointmentDraft.time,
        motivo: appointmentDraft.reason,
      });
      setAppointments(items => [...items, turno].sort((a, b) => a.date.localeCompare(b.date) || a.time.localeCompare(b.time)));
      setShowAppointmentForm(false);
      notify("Turno creado correctamente en estado Pendiente.");
    } catch (error) {
      notify(error instanceof Error ? error.message : "No se pudo crear el turno.");
    }
  };

  if (verificandoSesion) {
    return <main className="login-screen"><section className="login-card"><div className="login-intro"><h1>Verificando sesión</h1><p>Estamos comprobando tu acceso profesional.</p></div></section></main>;
  }

  if (!isAuthenticated) {
    return <LoginPage onLogin={(usuarioAutenticado) => {
      setUsuario(usuarioAutenticado);
      setSpecialty(usuarioAutenticado.especialidad === "UROLOGIA" ? "Urología" : "Reumatología");
      setIsAuthenticated(true);
      setSection("Inicio");
    }} />;
  }

  return <div className="app-shell">
    <aside className={`sidebar ${mobileNav ? "sidebar-open" : ""}`}>
      <div className="brand"><div className="brand-mark"><HeartPulse size={22} /></div><div><strong>clínica</strong><span>HISTORIA DIGITAL</span></div><button className="icon-button mobile-close" onClick={() => setMobileNav(false)}><X size={18} /></button></div>
      <div className="workspace-label">CONSULTORIO</div>
      <div className="doctor-switch">
        <div className={`avatar small ${specialty === "Urología" ? "blue" : "violet"}`}>{doctor.initials}</div>
        <div className="doctor-copy"><strong>{doctor.name}</strong><span>{doctor.role}</span></div>
      </div>
      <div className="workspace-label nav-label">MENÚ PRINCIPAL</div>
      <nav className="main-nav">{navItems.map(item => <button key={item.label} className={section === item.label ? "nav-item active" : "nav-item"} onClick={() => go(item.label)}><item.icon size={18} /><span>{item.label}</span>{item.label === "Consultas" && drafts > 0 && <em>{drafts}</em>}</button>)}</nav>
      <div className="sidebar-bottom"><div className="privacy-note"><ShieldCheck size={17} /><div><strong>Entorno privado</strong><span>Acceso profesional</span></div></div><button className="profile-button" onClick={handleLogout} title="Cerrar sesión"><div className="avatar tiny">{doctor.initials}</div><div><strong>{doctor.name}</strong><span>Cerrar sesión</span></div><LockKeyhole size={17} /></button></div>
    </aside>
    {mobileNav && <div className="scrim" onClick={() => setMobileNav(false)} />}
    <main className="main-area">
      <header className="topbar"><div className="topbar-left"><button className="icon-button mobile-menu" onClick={() => setMobileNav(true)}><Menu size={20} /></button><span className="breadcrumb">Consultorio <ChevronRight size={14} /> <strong>{section}</strong></span></div><div className="topbar-right"><span className="today-label"><CalendarDays size={15} /> {fechaHoraArgentina()}</span><button className="icon-button notification" onClick={() => notify("No tenés notificaciones nuevas.")}><Bell size={18} /><i /></button><div className="avatar tiny">{doctor.initials}</div></div></header>
      <div className="page-content">
        {selected ? <PatientProfile patient={selected} consultations={consultations.filter(c => c.patientId === selected.id)} documents={documents.filter(document => document.patientId === selected.id)} onUploadDocument={() => openDocumentUpload(selected.id)} tab={patientTab} setTab={setPatientTab} onBack={() => setSelectedPatient(null)} onConsult={() => openConsultation(selected.id)} onAddCoverage={() => setShowCoverageForm(true)} onEdit={abrirEdicionPaciente} onAddAntecedent={() => { setAntecedentEditingId(null); setAntecedentDraft({ category: "PERSONAL", description: "", startDate: "", endDate: "" }); setShowAntecedentForm(true); }} onEditAntecedent={abrirEdicionAntecedente} onToggleAntecedent={cambiarEstadoAntecedente} onFinishCoverage={finalizarCoberturaActual} loading={cargandoFicha} onRectify={consulta => { setRectificationDraft({ motivo: "", contenido: "" }); setRectify(consulta); }} /> :
          section === "Inicio" ? <DashboardPage doctor={doctor} appointments={todayAppointments} patients={patients} pending={pending} drafts={drafts} onNavigate={go} onPatient={setSelectedPatient} onAppointment={updateAppointment} onStart={openConsultation} onNewConsultation={() => { setConsultationPatientSearch(""); setShowConsultationPatientPicker(true); }} onNewAppointment={() => { setAppointmentDraft(current => ({ ...current, patientId: String(patients[0]?.id ?? "") })); setShowAppointmentForm(true); }} /> :
            section === "Agenda" ? <AgendaPage appointments={visibleAppointments} patients={patients} horarios={horarios} date={agendaDate} setDate={setAgendaDate} view={agendaView} setView={setAgendaView} onNew={() => { setAppointmentDraft(current => ({ ...current, patientId: String(patients[0]?.id ?? ""), date: agendaDate })); setShowAppointmentForm(true); }} onPatient={setSelectedPatient} onStatus={updateAppointment} onStart={openConsultation} onReprogram={abrirReprogramacion} /> :
              section === "Pacientes" ? <PatientsPage patients={visiblePatients} search={search} setSearch={setSearch} onNew={() => setShowPatientForm(true)} onOpen={setSelectedPatient} loading={cargandoPacientes} error={errorPacientes} /> :
                section === "Consultas" ? <ConsultationsPage consultations={consultations} patients={patients} onOpen={c => { setActiveConsultation(c); setShowConsultation(true); }} onRectify={consulta => { setRectificationDraft({ motivo: "", contenido: "" }); setRectify(consulta); }} /> :
                  section === "Documentos" ? <DocumentsPage patients={patients} documents={documents} consultations={consultations} search={documentSearch} setSearch={setDocumentSearch} onUpload={() => openDocumentUpload()} /> :
                    <SettingsPage doctor={doctor} specialty={specialty} />}
      </div>
      <footer className="footer"><span>Sistema Médico · Historia Clínica</span><span><LockKeyhole size={12} /> Acceso profesional · Datos protegidos</span></footer>
    </main>

    {showConsultationPatientPicker && <Modal title="Nueva consulta" subtitle="Buscá y seleccioná al paciente para comenzar su evolución." onClose={() => setShowConsultationPatientPicker(false)}>
      <div className="form-stack">
        <FormField label="Buscar paciente"><input autoFocus value={consultationPatientSearch} onChange={e => setConsultationPatientSearch(e.target.value)} placeholder="Nombre, apellido o DNI" /></FormField>
        <div className="consultation-patient-options">
          {patients.filter(patient => `${patient.firstName} ${patient.lastName} ${patient.dni}`.toLowerCase().includes(consultationPatientSearch.toLowerCase().trim())).map(patient => (
            <button key={patient.id} className="consultation-patient-option" onClick={() => { setShowConsultationPatientPicker(false); openConsultation(patient.id); }}>
              <span className="consultation-patient-avatar">{patient.firstName.charAt(0)}{patient.lastName.charAt(0)}</span>
              <span><strong>{fullName(patient)}</strong><small>DNI {patient.dni}</small></span>
              <ChevronRight size={17} />
            </button>
          ))}
          {patients.filter(patient => `${patient.firstName} ${patient.lastName} ${patient.dni}`.toLowerCase().includes(consultationPatientSearch.toLowerCase().trim())).length === 0 && <p className="form-hint">No encontramos pacientes con esa búsqueda.</p>}
        </div>
      </div>
      <div className="modal-actions"><button className="btn secondary" onClick={() => setShowConsultationPatientPicker(false)}>Cancelar</button><button className="btn primary" onClick={() => { setShowConsultationPatientPicker(false); setShowPatientForm(true); }}><Plus size={16} /> Nuevo paciente</button></div>
    </Modal>}
    {showPatientForm && <Modal title="Nuevo paciente" subtitle="El registro quedará asociado a tu especialidad." onClose={() => setShowPatientForm(false)}>
      <div className="form-grid">
        <FormField label="DNI *"><input value={patientDraft.dni} onChange={e => setPatientDraft({ ...patientDraft, dni: e.target.value })} placeholder="Ej. 30123456" /></FormField>
        <FormField label="Fecha de nacimiento *"><input type="date" value={patientDraft.birth} onChange={e => setPatientDraft({ ...patientDraft, birth: e.target.value })} /></FormField>
        <FormField label="Nombre *"><input value={patientDraft.firstName} onChange={e => setPatientDraft({ ...patientDraft, firstName: e.target.value })} placeholder="Nombre" /></FormField>
        <FormField label="Apellido *"><input value={patientDraft.lastName} onChange={e => setPatientDraft({ ...patientDraft, lastName: e.target.value })} placeholder="Apellido" /></FormField>
        <FormField label="Teléfono"><input value={patientDraft.phone} onChange={e => setPatientDraft({ ...patientDraft, phone: e.target.value })} placeholder="291 ..." /></FormField>
        <FormField label="Email"><input value={patientDraft.email} onChange={e => setPatientDraft({ ...patientDraft, email: e.target.value })} placeholder="correo@ejemplo.com" /></FormField>
        <div className="form-section-title">Obra social / prepaga (opcional)</div>
        <FormField label="Obra social o prepaga"><input value={patientDraft.insuranceProvider} onChange={e => setPatientDraft({ ...patientDraft, insuranceProvider: e.target.value })} placeholder="Ej. OSDE, IOMA, Swiss Medical" /></FormField>
        <FormField label="Plan"><input value={patientDraft.insurancePlan} onChange={e => setPatientDraft({ ...patientDraft, insurancePlan: e.target.value })} placeholder="Nombre o código del plan" /></FormField>
        <FormField label="Número de asociado"><input value={patientDraft.memberNumber} onChange={e => setPatientDraft({ ...patientDraft, memberNumber: e.target.value })} placeholder="Número de afiliado" /></FormField>
        <p className="form-hint">Si no tiene cobertura, dejá estos campos vacíos. Para cargar cobertura, completá obra social/prepaga y número de asociado.</p>
      </div><div className="modal-actions"><button className="btn secondary" onClick={() => setShowPatientForm(false)}>Cancelar</button><button className="btn primary" onClick={addPatient}><Plus size={16} /> Crear paciente</button></div>
    </Modal>}
    {showEditPatientForm && selected && <Modal title="Editar ficha del paciente" subtitle={`Actualización de datos personales de ${fullName(selected)}.`} onClose={() => setShowEditPatientForm(false)}>
      <div className="form-grid">
        <FormField label="Nombre *"><input value={editPatientDraft.firstName} onChange={e => setEditPatientDraft({ ...editPatientDraft, firstName: e.target.value })}/></FormField>
        <FormField label="Apellido *"><input value={editPatientDraft.lastName} onChange={e => setEditPatientDraft({ ...editPatientDraft, lastName: e.target.value })}/></FormField>
        <FormField label="Fecha de nacimiento"><input type="date" value={editPatientDraft.birth} onChange={e => setEditPatientDraft({ ...editPatientDraft, birth: e.target.value })}/></FormField>
        <FormField label="Teléfono"><input value={editPatientDraft.phone} onChange={e => setEditPatientDraft({ ...editPatientDraft, phone: e.target.value })}/></FormField>
        <FormField label="Email"><input type="email" value={editPatientDraft.email} onChange={e => setEditPatientDraft({ ...editPatientDraft, email: e.target.value })}/></FormField>
      </div>
      <div className="modal-actions"><button className="btn secondary" onClick={() => setShowEditPatientForm(false)}>Cancelar</button><button className="btn primary" onClick={guardarEdicionPaciente}>Guardar cambios</button></div>
    </Modal>}
    {showAntecedentForm && selected && <Modal title={antecedentEditingId ? "Editar antecedente" : "Agregar antecedente"} subtitle="El antecedente quedará en la ficha del paciente y no se copiará automáticamente a las consultas." onClose={() => setShowAntecedentForm(false)}>
      <div className="form-stack">
        <FormField label="Categoría"><select value={antecedentDraft.category} onChange={e => setAntecedentDraft({ ...antecedentDraft, category: e.target.value as typeof antecedentDraft.category })}>
          <option value="PERSONAL">Antecedente personal</option><option value="FAMILIAR">Antecedente familiar</option><option value="ALERGIA">Alergia</option><option value="MEDICACION_HABITUAL">Medicación habitual</option><option value="OTRO">Otro</option>
        </select></FormField>
        <FormField label="Descripción *"><textarea rows={4} value={antecedentDraft.description} onChange={e => setAntecedentDraft({ ...antecedentDraft, description: e.target.value })} placeholder="Descripción del antecedente..."/></FormField>
        <div className="form-grid"><FormField label="Fecha de inicio"><input type="date" value={antecedentDraft.startDate} onChange={e => setAntecedentDraft({ ...antecedentDraft, startDate: e.target.value })}/></FormField><FormField label="Fecha de finalización"><input type="date" value={antecedentDraft.endDate} onChange={e => setAntecedentDraft({ ...antecedentDraft, endDate: e.target.value })}/></FormField></div>
      </div>
      <div className="modal-actions"><button className="btn secondary" onClick={() => setShowAntecedentForm(false)}>Cancelar</button><button className="btn primary" onClick={guardarAntecedente}>{antecedentEditingId ? "Guardar cambios" : "Guardar antecedente"}</button></div>
    </Modal>}
    {showCoverageForm && selected && <Modal title="Agregar obra social / prepaga" subtitle={`Cobertura para ${fullName(selected)}.`} onClose={() => setShowCoverageForm(false)}>
      <div className="form-stack">
        <FormField label="Obra social o prepaga *"><input value={coverageDraft.provider} onChange={e => setCoverageDraft({ ...coverageDraft, provider: e.target.value })} placeholder="Ej. OSDE, IOMA, Swiss Medical" /></FormField>
        <FormField label="Plan"><input value={coverageDraft.plan} onChange={e => setCoverageDraft({ ...coverageDraft, plan: e.target.value })} placeholder="Nombre o código del plan" /></FormField>
        <FormField label="Número de asociado *"><input value={coverageDraft.memberNumber} onChange={e => setCoverageDraft({ ...coverageDraft, memberNumber: e.target.value })} placeholder="Número de afiliado" /></FormField><FormField label="Vigente desde *"><input type="date" value={coverageDraft.validFrom} onChange={e => setCoverageDraft({ ...coverageDraft, validFrom: e.target.value })} /></FormField>
      </div>
      <div className="modal-actions"><button className="btn secondary" onClick={() => setShowCoverageForm(false)}>Cancelar</button><button className="btn primary" onClick={addCoverage}><Plus size={16}/> Agregar cobertura</button></div>
    </Modal>}
    {turnoAReprogramar && <Modal title="Reprogramar turno" subtitle="Se actualizará el turno existente y se conservará el historial del cambio." onClose={() => setTurnoAReprogramar(null)}>
      <div className="form-grid">
        <FormField label="Nueva fecha"><input type="date" min={today} value={reprogramacionDraft.fecha} onChange={e => setReprogramacionDraft({ ...reprogramacionDraft, fecha: e.target.value })}/></FormField>
        <FormField label="Nuevo horario"><input type="time" value={reprogramacionDraft.hora} onChange={e => setReprogramacionDraft({ ...reprogramacionDraft, hora: e.target.value })}/></FormField>
      </div>
      <FormField label="Motivo del cambio (opcional)"><textarea rows={2} value={reprogramacionDraft.motivo} onChange={e => setReprogramacionDraft({ ...reprogramacionDraft, motivo: e.target.value })} placeholder="Motivo de la reprogramación..."/></FormField>
      <div className="modal-actions"><button className="btn secondary" onClick={() => setTurnoAReprogramar(null)}>Cancelar</button><button className="btn primary" onClick={guardarReprogramacion}>Guardar cambio</button></div>
    </Modal>}
    {showAppointmentForm && <Modal title="Nuevo turno" subtitle="Los turnos nuevos comienzan en estado Pendiente." onClose={() => setShowAppointmentForm(false)}>
      <div className="form-stack"><FormField label="Paciente"><select value={appointmentDraft.patientId} onChange={e => setAppointmentDraft({ ...appointmentDraft, patientId: e.target.value })}>{patients.map(p => <option key={p.id} value={p.id}>{fullName(p)} · {p.dni}</option>)}</select></FormField><div className="form-grid"><FormField label="Fecha"><input type="date" value={appointmentDraft.date} onChange={e => setAppointmentDraft({ ...appointmentDraft, date: e.target.value })} /></FormField><FormField label="Horario"><input type="time" value={appointmentDraft.time} onChange={e => setAppointmentDraft({ ...appointmentDraft, time: e.target.value })} /></FormField></div><FormField label="Motivo (opcional)"><input value={appointmentDraft.reason} onChange={e => setAppointmentDraft({ ...appointmentDraft, reason: e.target.value })} placeholder="Motivo del turno" /></FormField></div><div className="modal-actions"><button className="btn secondary" onClick={() => setShowAppointmentForm(false)}>Cancelar</button><button className="btn primary" onClick={addAppointment}><CalendarCheck size={16} /> Guardar turno</button></div>
    </Modal>}
    {showConsultation && activeConsultation && <Modal wide title={activeConsultation.status === "Finalizada" ? "Evolución clínica" : "Consulta clínica"} subtitle={`${fullName(patientById(patients, activeConsultation.patientId))} · ${doctor.name}`} onClose={() => { setShowConsultation(false); setPreview(false); }}>
      {activeConsultation.status === "Finalizada" ? <><ConsultationReadOnly consultation={activeConsultation} /><section className="consultation-attached-documents"><h3>Estudios y documentos adjuntos</h3><DocumentList documents={documents.filter(document => document.consultationId === activeConsultation.id)} patients={patients} consultations={consultations} /></section></> : preview ? <div className="preview-document"><div className="preview-head"><div className="brand-mark"><HeartPulse size={20} /></div><div><strong>Historia clínica</strong><span>{doctor.name} · {specialty}</span></div><span className="status-pill draft">Vista previa</span></div><h3>{fullName(patientById(patients, activeConsultation.patientId))}</h3><p className="muted">{formatDate(activeConsultation.date)} · {activeConsultation.type}</p><div className="preview-row"><strong>Obra social / prepaga</strong><p>{activeConsultation.coverage ? `${activeConsultation.coverage.provider} · ${activeConsultation.coverage.plan} · Asociado ${activeConsultation.coverage.memberNumber}` : "Particular / sin cobertura"}</p></div>{consultationFields.map(([key, label]) => <div className="preview-row" key={key}><strong>{label}</strong><p>{activeConsultation[key as keyof Consultation] as string || "Sin completar"}</p></div>)}</div> :
        <ConsultationEditor value={activeConsultation} onChange={setActiveConsultation} specialty={specialty} patient={patientById(patients, activeConsultation.patientId)} />}
      <div className="modal-actions">{activeConsultation.status === "Finalizada" ? <button className="btn secondary" onClick={() => setShowConsultation(false)}>Cerrar</button> : preview ? <><button className="btn secondary" onClick={() => setPreview(false)}>Volver a editar</button><button className="btn primary" onClick={finalizeConsultation}><CheckCircle2 size={16} /> Confirmar y finalizar</button></> : <><button className="btn secondary" onClick={saveDraft}><Save size={16} /> Guardar borrador</button><button className="btn primary" onClick={() => setPreview(true)}><Eye size={16} /> Vista previa</button></>}</div>
    </Modal>}
    {rectify && <Modal title="Rectificar evolución" subtitle="La evolución original se conservará sin modificaciones." onClose={() => setRectify(null)}><div className="notice warning"><AlertCircle size={17} /> La rectificación quedará vinculada al documento original.</div><FormField label="Motivo de la rectificación *"><textarea rows={2} value={rectificationDraft.motivo} onChange={e => setRectificationDraft({ ...rectificationDraft, motivo: e.target.value })} placeholder="Por qué se realiza la rectificación..." /></FormField><FormField label="Contenido de la rectificación *"><textarea rows={4} value={rectificationDraft.contenido} onChange={e => setRectificationDraft({ ...rectificationDraft, contenido: e.target.value })} placeholder="Aclaración o corrección que se incorpora al historial..." /></FormField><div className="modal-actions"><button className="btn secondary" onClick={() => setRectify(null)}>Cancelar</button><button className="btn primary" onClick={async () => {
      if (!rectify || typeof rectify.id !== "string") return;
      if (rectificationDraft.motivo.trim().length < 5 || rectificationDraft.contenido.trim().length < 2) {
        notify("Completá el motivo y el contenido de la rectificación.");
        return;
      }
      try {
        await rectificarConsultaApi(rectify.id, rectificationDraft.motivo.trim(), rectificationDraft.contenido.trim());
        const actualizada = await obtenerConsultaApi(rectify.id);
        setConsultations(items => [actualizada, ...items.filter(item => item.id !== actualizada.id)]);
        setRectify(null);
        setRectificationDraft({ motivo: "", contenido: "" });
        notify("Rectificación registrada sin modificar la consulta original.");
      } catch (error) {
        notify(error instanceof Error ? error.message : "No se pudo registrar la rectificación.");
      }
    }}><Check size={16} /> Registrar rectificación</button></div></Modal>}
    {showDocumentUpload && <DocumentUploadModal patients={patients} consultations={consultations} initialPatientId={documentPatientId} onClose={() => { setShowDocumentUpload(false); setDocumentPatientId(undefined); }} onSave={addClinicalDocument} />}
    {toast && <div className="toast"><CheckCircle2 size={17} />{toast}</div>}
  </div>;
}
