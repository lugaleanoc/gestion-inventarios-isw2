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
