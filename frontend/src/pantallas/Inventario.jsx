import { useState } from "react";
import Pestanas from "../componentes/Pestanas.jsx";
import Alertas from "./inventario/Alertas.jsx";
import Bodegas from "./inventario/Bodegas.jsx";
import Categorias from "./inventario/Categorias.jsx";
import Movimientos from "./inventario/Movimientos.jsx";
import Productos from "./inventario/Productos.jsx";
import Stock from "./inventario/Stock.jsx";

const PESTANAS = [
  { id: "productos", titulo: "Productos", pantalla: Productos },
  { id: "categorias", titulo: "Categorías", pantalla: Categorias },
  { id: "bodegas", titulo: "Bodegas", pantalla: Bodegas },
  { id: "stock", titulo: "Stock", pantalla: Stock },
  { id: "movimientos", titulo: "Movimientos", pantalla: Movimientos },
  { id: "alertas", titulo: "Alertas e indicadores", pantalla: Alertas },
];

export default function Inventario() {
  const [actual, setActual] = useState("productos");
  const Pantalla = PESTANAS.find((p) => p.id === actual).pantalla;
  return (
    <section>
      <h2>Inventario</h2>
      <Pestanas opciones={PESTANAS} actual={actual} alCambiar={setActual} />
      <Pantalla key={actual} />
    </section>
  );
}
