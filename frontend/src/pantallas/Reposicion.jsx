import { useState } from "react";
import Pestanas from "../componentes/Pestanas.jsx";
import Ordenes from "./reposicion/Ordenes.jsx";
import ResumenReposicion from "./reposicion/ResumenReposicion.jsx";
import Solicitudes from "./reposicion/Solicitudes.jsx";

const PESTANAS = [
  { id: "solicitudes", titulo: "Solicitudes", pantalla: Solicitudes },
  { id: "ordenes", titulo: "Órdenes de compra", pantalla: Ordenes },
  { id: "resumen", titulo: "Resumen", pantalla: ResumenReposicion },
];

export default function Reposicion() {
  const [actual, setActual] = useState("solicitudes");
  const Pantalla = PESTANAS.find((p) => p.id === actual).pantalla;
  return (
    <section>
      <h2>Reposición</h2>
      <Pestanas opciones={PESTANAS} actual={actual} alCambiar={setActual} />
      <Pantalla key={actual} />
    </section>
  );
}
