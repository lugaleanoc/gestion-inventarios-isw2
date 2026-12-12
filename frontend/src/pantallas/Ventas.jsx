import { useState } from "react";
import Pestanas from "../componentes/Pestanas.jsx";
import BalanceDiario from "./ventas/BalanceDiario.jsx";
import ListaVentas from "./ventas/ListaVentas.jsx";
import MovimientosCaja from "./ventas/MovimientosCaja.jsx";
import NuevaVenta from "./ventas/NuevaVenta.jsx";
import Reporte from "./ventas/Reporte.jsx";
import ResumenVentas from "./ventas/ResumenVentas.jsx";

const PESTANAS = [
  { id: "nueva", titulo: "Registrar venta", pantalla: NuevaVenta },
  { id: "lista", titulo: "Ventas", pantalla: ListaVentas },
  { id: "resumen", titulo: "Resumen de ventas", pantalla: ResumenVentas },
  { id: "diario", titulo: "Balance diario", pantalla: BalanceDiario },
  { id: "movimientos", titulo: "Movimientos de caja", pantalla: MovimientosCaja },
  { id: "reporte", titulo: "Reporte por período", pantalla: Reporte },
];

export default function Ventas() {
  const [actual, setActual] = useState("nueva");
  const Pantalla = PESTANAS.find((p) => p.id === actual).pantalla;
  return (
    <section>
      <h2>Ventas y balance</h2>
      <Pestanas opciones={PESTANAS} actual={actual} alCambiar={setActual} />
      <Pantalla key={actual} />
    </section>
  );
}
