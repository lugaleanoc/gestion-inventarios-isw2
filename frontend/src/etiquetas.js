export const CANALES = [
  { valor: "tienda_fisica", texto: "Tienda física" },
  { valor: "tienda_web", texto: "Tienda web" },
];

export const MEDIOS_PAGO = [
  { valor: "efectivo", texto: "Efectivo" },
  { valor: "tarjeta", texto: "Tarjeta" },
  { valor: "qr", texto: "QR" },
];

export const ESTADOS_VENTA = [
  { valor: "en_proceso", texto: "En proceso" },
  { valor: "confirmada", texto: "Confirmada" },
  { valor: "rechazada", texto: "Rechazada" },
];

export const ESTADOS_BALANCE = [
  { valor: "registrado", texto: "Registrado" },
  { valor: "pendiente", texto: "Pendiente" },
  { valor: "no_aplica", texto: "No aplica" },
];

export const TIPOS_BALANCE = [
  { valor: "ingreso", texto: "Ingreso" },
  { valor: "egreso", texto: "Egreso" },
  { valor: "ajuste", texto: "Ajuste" },
];

export const ORIGENES_BALANCE = [
  { valor: "venta", texto: "Venta" },
  { valor: "manual", texto: "Manual" },
  { valor: "ajuste", texto: "Ajuste" },
];

export function texto(lista, valor) {
  return lista.find((x) => x.valor === valor)?.texto ?? valor ?? "—";
}

export const ESTADOS_SOLICITUD = [
  { valor: "pendiente", texto: "Pendiente" },
  { valor: "aprobada", texto: "Aprobada" },
  { valor: "rechazada", texto: "Rechazada" },
  { valor: "en_orden", texto: "En orden" },
  { valor: "recibida", texto: "Recibida" },
];

export const ORIGENES_SOLICITUD = [
  { valor: "automatica", texto: "Automática" },
  { valor: "manual", texto: "Manual" },
];

export const ESTADOS_ORDEN = [
  { valor: "emitida", texto: "Emitida" },
  { valor: "recibida", texto: "Recibida" },
  { valor: "cancelada", texto: "Cancelada" },
];

export const FUENTES = {
  configuracion: "Configuración",
  ventas: "Ventas",
  inventario: "Inventario",
  reposicion: "Reposición",
  balance: "Balance diario",
};

export const METRICAS_DASHBOARD = {
  ventas_por_canal: { titulo: "Ventas por canal", dinero: true },
  productos_baja_rotacion: { titulo: "Productos de baja rotación", dinero: false },
  productos_agotados: { titulo: "Productos agotados", dinero: false },
  estado_reposiciones: { titulo: "Estado de las reposiciones", dinero: false },
  balance_diario: { titulo: "Balance diario", dinero: true },
  ingresos_egresos: { titulo: "Ingresos y egresos", dinero: true },
  valor_inventario: { titulo: "Valor del inventario", dinero: true },
};

const NOMBRES_CLAVE = {
  tienda_fisica: "Tienda física",
  tienda_web: "Tienda web",
  efectivo: "Efectivo",
  tarjeta: "Tarjeta",
  qr: "QR",
  total: "Total",
  ingresos: "Ingresos",
  egresos: "Egresos",
  disponible: "Disponible",
  ajustes: "Ajustes",
  pendiente: "Pendiente",
  aprobada: "Aprobada",
  en_orden: "En orden",
  recibida: "Recibida",
  rechazada: "Rechazada",
  emitida: "Emitida",
  cancelada: "Cancelada",
  nombre: "Producto",
  productoId: "Id",
  valor: "Valor",
};

export function nombreClave(clave) {
  if (NOMBRES_CLAVE[clave]) return NOMBRES_CLAVE[clave];
  const t = String(clave).replace(/_/g, " ").replace(/([a-z])([A-Z])/g, "$1 $2").toLowerCase();
  return t.charAt(0).toUpperCase() + t.slice(1);
}
