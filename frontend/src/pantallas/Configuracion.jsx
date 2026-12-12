import { useState } from "react";
import Pestanas from "../componentes/Pestanas.jsx";
import Empresa from "./configuracion/Empresa.jsx";
import Locales from "./configuracion/Locales.jsx";
import Preferencias from "./configuracion/Preferencias.jsx";
import StockMinimo from "./configuracion/StockMinimo.jsx";
import TiendasWeb from "./configuracion/TiendasWeb.jsx";
import Usuarios from "./configuracion/Usuarios.jsx";

const PESTANAS = [
  { id: "empresa", titulo: "Empresa", pantalla: Empresa },
  { id: "locales", titulo: "Locales", pantalla: Locales },
  { id: "usuarios", titulo: "Usuarios", pantalla: Usuarios },
  { id: "tiendas", titulo: "Tiendas web", pantalla: TiendasWeb },
  { id: "stock", titulo: "Stock mínimo", pantalla: StockMinimo },
  { id: "preferencias", titulo: "Alertas y dashboard", pantalla: Preferencias },
];

export default function Configuracion() {
  const [actual, setActual] = useState("empresa");
  const Pantalla = PESTANAS.find((p) => p.id === actual).pantalla;
  return (
    <section>
      <h2>Configuración</h2>
      <Pestanas opciones={PESTANAS} actual={actual} alCambiar={setActual} />
      <Pantalla key={actual} />
    </section>
  );
}
