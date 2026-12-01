import { useState, type FormEvent } from "react";
import { ArrowRight, HeartPulse, LockKeyhole, ShieldCheck } from "lucide-react";
import { iniciarSesion, type UsuarioAutenticado } from "../../services/autenticacion";

export function LoginPage({ onLogin }: { onLogin: (usuario: UsuarioAutenticado) => void }) {
  const [email, setEmail] = useState("");
  const [clave, setClave] = useState("");
  const [error, setError] = useState("");
  const [cargando, setCargando] = useState(false);

  const submit = async (evento: FormEvent<HTMLFormElement>) => {
    evento.preventDefault();
    setError("");
    setCargando(true);
    try {
      const respuesta = await iniciarSesion(email.trim(), clave);
      onLogin(respuesta.usuario);
    } catch (error) {
      setError(error instanceof Error ? error.message : "No se pudo iniciar sesión.");
    } finally {
      setCargando(false);
    }
  };

  return (
    <main className="login-screen">
      <section className="login-card">
        <div className="login-brand">
          <div className="brand-mark"><HeartPulse size={24} /></div>
          <div><strong>clínica</strong><span>HISTORIA DIGITAL</span></div>
        </div>
        <div className="login-intro">
          <span className="login-eyebrow">CONSULTORIO MÉDICO</span>
          <h1>Bienvenido</h1>
          <p>Ingresá con las credenciales de tu cuenta profesional.</p>
        </div>
        <form className="login-form" onSubmit={submit}>
          <label className="login-label" htmlFor="email-profesional">Correo electrónico</label>
          <div className="login-input-wrap">
            <input id="email-profesional" type="email" autoComplete="username" value={email}
              onChange={evento => setEmail(evento.target.value)} placeholder="doctor@consultorio.com" required />
          </div>
          <label className="login-label" htmlFor="clave-profesional">Contraseña</label>
          <div className="login-input-wrap">
            <LockKeyhole size={17} />
            <input id="clave-profesional" type="password" autoComplete="current-password" value={clave}
              onChange={evento => setClave(evento.target.value)} placeholder="Ingresá tu contraseña" required />
          </div>
          {error && <p className="form-error" role="alert">{error}</p>}
          <button className="btn primary login-submit" type="submit" disabled={cargando}>
            {cargando ? "Verificando..." : "Ingresar al consultorio"} <ArrowRight size={17} />
          </button>
        </form>
        <div className="login-security-note">
          <ShieldCheck size={17} />
          <span><strong>Acceso profesional protegido</strong> La identidad y especialidad se obtienen de la sesión validada por el servidor.</span>
        </div>
      </section>
      <p className="login-disclaimer">Acceso restringido a profesionales autorizados.</p>
    </main>
  );
}
