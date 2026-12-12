import { useState } from "react";
import Pestanas from "../componentes/Pestanas.jsx";
import {
  Agotados,
  BalanceReporte,
  Dashboard as Resumen,
  InventarioReporte,
  PorLocal,
  Reposiciones,
  VentasPorCanal,
} from "./reportes/Vistas.jsx";

const PESTANAS = [
  { id: "dashboard", titulo: "Dashboard", pantalla: Resumen },
  { id: "ventas", titulo: "Ventas por canal", pantalla: VentasPorCanal },
  { id: "inventario", titulo: "Inventario", pantalla: InventarioReporte },
  { id: "agotados", titulo: "Agotados", pantalla: Agotados },
  { id: "reposiciones", titulo: "Reposiciones", pantalla: Reposiciones },
  { id: "balance", titulo: "Balance", pantalla: BalanceReporte },
  { id: "local", titulo: "Por local", pantalla: PorLocal },
];

export default function Dashboard() {
  const [actual, setActual] = useState("dashboard");
  const Pantalla = PESTANAS.find((p) => p.id === actual).pantalla;
  return (
    <section>
      <h2>Dashboard y reportes</h2>
      <Pestanas opciones={PESTANAS} actual={actual} alCambiar={setActual} />
      <Pantalla key={actual} />
    </section>
  );
}
