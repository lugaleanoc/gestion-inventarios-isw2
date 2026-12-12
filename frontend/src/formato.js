const pesos = new Intl.NumberFormat("es-CO", {
  style: "currency",
  currency: "COP",
  maximumFractionDigits: 0,
});

export function moneda(valor) {
  if (valor === null || valor === undefined || valor === "") return "—";
  return pesos.format(Number(valor));
}

// El sistema guarda las horas en UTC a veces sin indicarlo ("2026-12-12T18:33:29").
// Sin la "Z" el navegador las leería como hora local y saldrían corridas.
function leerFecha(iso) {
  const conZona = /[zZ]$|[+-]\d\d:\d\d$/.test(iso) ? iso : `${iso}Z`;
  return new Date(conZona);
}

export function fechaHora(iso) {
  if (!iso) return "—";
  return leerFecha(iso).toLocaleString("es-CO");
}

export function fechaCorta(iso) {
  if (!iso) return "—";
  const soloDia = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (soloDia) return `${soloDia[3]}/${soloDia[2]}/${soloDia[1]}`;
  return leerFecha(iso).toLocaleDateString("es-CO");
}

export function hoy() {
  return new Date().toLocaleDateString("sv-SE");
}

export function inicioDeMes() {
  const d = new Date();
  return new Date(d.getFullYear(), d.getMonth(), 1).toLocaleDateString("sv-SE");
}
