export function fechaActualArgentina(): string {
  const partes = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Argentina/Buenos_Aires",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const valores = Object.fromEntries(partes.map(parte => [parte.type, parte.value]));
  return `${valores.year}-${valores.month}-${valores.day}`;
}

export function fechaHoraArgentina(fecha = new Date()): string {
  return new Intl.DateTimeFormat("es-AR", {
    timeZone: "America/Argentina/Buenos_Aires",
    dateStyle: "full",
    timeStyle: "short",
  }).format(fecha);
}

export function sumarDiasFecha(fecha: string, dias: number): string {
  const valor = new Date(`${fecha}T12:00:00.000Z`);
  valor.setUTCDate(valor.getUTCDate() + dias);
  return valor.toISOString().slice(0, 10);
}

export function rangoAgenda(fecha: string, vista: "Día" | "Semana" | "Mes") {
  if (vista === "Día") return { desde: fecha, hasta: fecha };
  if (vista === "Semana") {
    const dia = new Date(`${fecha}T12:00:00.000Z`).getUTCDay();
    const desde = sumarDiasFecha(fecha, -((dia + 6) % 7));
    return { desde, hasta: sumarDiasFecha(desde, 6) };
  }
  const [anio, mes] = fecha.split("-").map(Number);
  const desde = `${anio}-${String(mes).padStart(2, "0")}-01`;
  const ultimoDia = new Date(Date.UTC(anio, mes, 0)).getUTCDate();
  const hasta = `${anio}-${String(mes).padStart(2, "0")}-${String(ultimoDia).padStart(2, "0")}`;
  return { desde, hasta };
}

export function diasEntre(desde: string, hasta: string): string[] {
  const resultado: string[] = [];
  let actual = desde;
  while (actual <= hasta) {
    resultado.push(actual);
    actual = sumarDiasFecha(actual, 1);
  }
  return resultado;
}
