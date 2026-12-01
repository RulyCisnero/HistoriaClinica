import { Activity, CalendarDays, Check, ChevronDown, ChevronLeft, ChevronRight, ClipboardList, Clock3, FileText, HeartPulse, LayoutDashboard, LogOut, Menu, MoreHorizontal, Plus, Search, Settings, ShieldCheck, Stethoscope, UserRound, Users, X, AlertCircle, ArrowUpRight, Paperclip, Save, CheckCircle2, FilePlus2, SlidersHorizontal, Bell, CalendarCheck, Filter, Pencil, Eye, Download, LockKeyhole } from "lucide-react";
import type { ClinicalDocument, Consultation, Identificador, Patient } from "../../types";
import { PatientDocumentsPanel } from "../../components/documents/PatientDocumentsPanel";
import { formatDate, fullName, initials } from "../../utils/formatters";
import { PageTitle } from "../../components/shared/PageTitle";
import { EmptyState } from "../../components/shared/EmptyState";
import { StatusPill } from "../../components/shared/StatusPill";
export function PatientsPage({patients,search,setSearch,onNew,onOpen,loading=false,error=""}:{patients:Patient[];search:string;setSearch:(s:string)=>void;onNew:()=>void;onOpen:(id:string|number)=>void;loading?:boolean;error?:string}){return <><PageTitle eyebrow="REGISTRO CLÍNICO" title="Pacientes" description="Administrá los pacientes de tu registro profesional." action={<button className="btn primary" onClick={onNew}><Plus size={16}/> Nuevo paciente</button>}/><div className="panel table-panel"><div className="table-toolbar"><div className="search-box"><Search size={17}/><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Buscar por DNI, nombre o apellido..."/>{search&&<button onClick={()=>setSearch("")}><X size={15}/></button>}</div><button className="btn secondary small-btn"><Filter size={15}/> Filtros</button></div><div className="table-wrap">{error && <p className="form-error" role="alert">{error}</p>}{loading && <p className="form-hint">Actualizando registro de pacientes...</p>}<table><thead><tr><th>PACIENTE</th><th>DNI</th><th>TELÉFONO</th><th>ÚLTIMA CONSULTA</th><th>ESTADO</th><th/></tr></thead><tbody>{patients.map(p=><tr key={p.id}><td><button className="table-person" onClick={()=>onOpen(p.id)}><div className="avatar patient-avatar">{initials(p)}</div><span><strong>{fullName(p)}</strong><small>{p.email||"Sin email registrado"}</small></span></button></td><td className="mono">{p.dni}</td><td>{p.phone||"—"}</td><td>{p.lastVisit}</td><td><span className={`patient-state ${p.status==="Nuevo"?"new":""}`}>{p.status}</span></td><td><button className="icon-button" onClick={()=>onOpen(p.id)}><ChevronRight size={17}/></button></td></tr>)}</tbody></table>{!loading&&patients.length===0&&<EmptyState icon={Users} title={search?"No encontramos pacientes":"Todavía no hay pacientes registrados"} text={search?"Probá con otro nombre o DNI.":"Creá el primer paciente para comenzar a utilizar la historia clínica."}/>} </div><div className="table-foot"><span>Mostrando {patients.length} pacientes</span><span>Registro de {patients.length} pacientes</span></div></div></>}
export function PatientProfile({
  patient: p,
  consultations,
  documents,
  tab,
  setTab,
  onBack,
  onConsult,
  onAddCoverage,
  onEdit,
  onAddAntecedent,
  onEditAntecedent,
  onToggleAntecedent,
  onFinishCoverage,
  loading,
  onRectify,
  onUploadDocument,
}: {
  patient: Patient;
  consultations: Consultation[];
  documents: ClinicalDocument[];
  tab: "Resumen" | "Historia clínica" | "Antecedentes" | "Documentos";
  setTab: (t: "Resumen" | "Historia clínica" | "Antecedentes" | "Documentos") => void;
  onBack: () => void;
  onConsult: () => void;
  onAddCoverage: () => void;
  onEdit: () => void;
  onAddAntecedent: () => void;
  onEditAntecedent: (id: string) => void;
  onToggleAntecedent: (id: string, active: boolean) => void;
  onFinishCoverage: (id: string | number) => void;
  loading: boolean;
  onRectify: (c: Consultation) => void;
  onUploadDocument: () => void;
}) {
  return (
    <>
      <button className="back-link" onClick={onBack}><ChevronLeft size={16} /> Volver a pacientes</button>
      <div className="patient-profile-head">
        <div className="patient-heading"><div className="avatar profile-avatar">{initials(p)}</div><div><div className="eyebrow">FICHA DEL PACIENTE</div><h1>{fullName(p)}</h1><p>DNI {p.dni} · Nacimiento {p.birth ? formatDate(p.birth) : "No informado"}</p></div></div>
        <div className="profile-actions"><button className="btn secondary" onClick={onEdit}><Pencil size={15} /> Editar ficha</button><button className="btn primary" onClick={onConsult}><Plus size={16} /> Nueva consulta</button></div>
      </div>
      <div className="patient-tabs">{(["Resumen", "Historia clínica", "Antecedentes", "Documentos"] as const).map(t => <button key={t} className={tab === t ? "active" : ""} onClick={() => setTab(t)}>{t}</button>)}</div>
      {tab === "Resumen" && <div className="patient-detail-grid">
        <section className="panel detail-card"><h2>Datos de contacto</h2><Info label="Teléfono" value={p.phone || "No registrado"} /><Info label="Email" value={p.email || "No registrado"} /><Info label="Estado" value={p.status} /><Info label="Última consulta" value={p.lastVisit} /><div className="coverage-history"><strong>Obras sociales y prepagas</strong>{(p.insuranceCoverages ?? []).length === 0 && <p>Sin coberturas registradas.</p>}{(p.insuranceCoverages ?? []).map(c => <div className="coverage-history-item" key={c.id}><span><b>{c.provider}</b> · {c.plan} · Asociado {c.memberNumber}<small>{c.validFrom ? ` · Desde ${formatDate(c.validFrom)}` : ""}{c.validTo ? ` · Hasta ${formatDate(c.validTo)}` : ""}</small></span><StatusPill status={c.status}/>{c.status === "Activa" && <button className="text-action" onClick={() => onFinishCoverage(c.id)}>Finalizar vigencia</button>}</div>)}<div className="coverage-profile-action"><button className="text-action" onClick={onAddCoverage}><Plus size={14}/> Agregar cobertura</button></div></div></section>
        <section className="panel detail-card"><div className="panel-heading"><div><h2>Antecedentes</h2><p>Referencia clínica del paciente</p></div><button className="text-action" onClick={() => setTab("Antecedentes")}>Ver todos <ArrowUpRight size={14} /></button></div><Info label="Personales" value={p.personal} /><Info label="Alergias" value={p.allergies} /><Info label="Medicación habitual" value={p.medication} /></section>
        <section className="panel detail-card wide-detail"><div className="panel-heading"><div><h2>Actividad clínica reciente</h2><p>Últimos registros del paciente</p></div><button className="text-action" onClick={() => setTab("Historia clínica")}>Ver historia <ArrowUpRight size={14} /></button></div>{consultations.slice(0, 3).map(c => <TimelineItem key={c.id} c={c} />)}{consultations.length === 0 && <EmptyState icon={ClipboardList} title="Sin consultas registradas" text="Podés iniciar la primera consulta desde esta ficha." />}</section>
      </div>}
      {tab === "Historia clínica" && <section className="panel detail-card"><div className="panel-heading"><div><h2>Consultas</h2><p>Registros de atención del paciente</p></div><button className="btn primary small-btn" onClick={onConsult}><Plus size={15} /> Nueva consulta</button></div>{consultations.map(c => <div key={c.id}><TimelineItem c={c} />{c.status === "Finalizada" && !c.rectification && <button className="text-action timeline-action" onClick={() => onRectify(c)}>Registrar rectificación <ArrowUpRight size={14} /></button>}</div>)}{consultations.length === 0 && <EmptyState icon={ClipboardList} title="Sin consultas registradas" text="Las consultas finalizadas aparecerán aquí." />}</section>}
      {tab === "Antecedentes" && <section className="panel detail-card"><div className="panel-heading"><div><h2>Antecedentes del paciente</h2><p>Información de referencia editable en el perfil</p></div><button className="btn primary small-btn" onClick={onAddAntecedent}><Plus size={15}/> Agregar antecedente</button></div>
        {loading && <p className="form-hint">Cargando antecedentes...</p>}
        {(p.antecedentes ?? []).length === 0 && !loading && <EmptyState icon={ClipboardList} title="Sin antecedentes registrados" text="Agregá antecedentes personales, familiares, alergias o medicación habitual."/>}
        {(p.antecedentes ?? []).map(a => <div className="antecedent-record" key={a.id}><div><strong>{({PERSONAL:"Personal",FAMILIAR:"Familiar",ALERGIA:"Alergia",MEDICACION_HABITUAL:"Medicación habitual",OTRO:"Otro"})[a.category]}</strong><p>{a.description}</p><small>{a.startDate ? `Desde ${formatDate(a.startDate)}` : "Sin fecha de inicio"}{a.endDate ? ` · Hasta ${formatDate(a.endDate)}` : ""}</small></div><StatusPill status={a.active ? "Activo" : "Inactivo"}/><button className="text-action" onClick={() => onEditAntecedent(a.id)}>Editar</button><button className="text-action" onClick={() => onToggleAntecedent(a.id, !a.active)}>{a.active ? "Desactivar" : "Reactivar"}</button></div>)}
        <div className="notice info">Estos antecedentes se consultan como referencia y no se copian automáticamente en cada evolución.</div></section>}
      {tab === "Documentos" && <PatientDocumentsPanel patient={p} documents={documents} consultations={consultations} onUpload={onUploadDocument} />}
    </>
  );
}
export function Info({label,value}:{label:string;value:string}){return <div className="info-row"><span>{label}</span><strong>{value}</strong></div>}
export function TimelineItem({c}:{c:Consultation}){return <div className="timeline-item"><div className="timeline-dot"/><div className="timeline-content"><div className="timeline-meta"><strong>{formatDate(c.date)} · {c.time}</strong><StatusPill status={c.rectification?"Rectificación":c.status}/></div><h3>{c.rectification?"Rectificación de evolución":c.reason||c.type}</h3><p>{c.rectification||c.diagnosis||"Borrador de consulta en preparación."}</p>{c.rectification&&<small>Documento original conservado.</small>}</div></div>}