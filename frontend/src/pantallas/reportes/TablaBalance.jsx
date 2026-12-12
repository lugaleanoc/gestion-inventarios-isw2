import { moneda } from "../../formato.js";
import { MEDIOS_PAGO } from "../../etiquetas.js";
import Tabla from "../../componentes/Tabla.jsx";
import Valor from "./Valor.jsx";

export function esBalanceCompleto(v) {
  return Boolean(v) && typeof v === "object" && !Array.isArray(v) && Boolean(v.ingresos && v.egresos && v.disponible);
}

export default function TablaBalance({ v }) {
  const filas = [...MEDIOS_PAGO, { valor: "total", texto: "Total" }];
  return (
    <div>
      {v.fecha && <p className="suave">Fecha: {v.fecha}</p>}
      <Tabla
        columnas={[
          { titulo: "Medio", ver: (f) => f.texto },
          { titulo: "Ingresos", ver: (f) => moneda(v.ingresos?.[f.valor] ?? 0) },
          { titulo: "Egresos", ver: (f) => moneda(v.egresos?.[f.valor] ?? 0) },
          { titulo: "Ajustes", ver: (f) => moneda(v.ajustes?.[f.valor] ?? 0) },
          { titulo: "Disponible", ver: (f) => <strong>{moneda(v.disponible?.[f.valor] ?? 0)}</strong> },
        ]}
        filas={filas}
      />
      {v.ventasPorCanal && (
        <>
          <h4>Ventas por canal</h4>
          <Valor v={v.ventasPorCanal} dinero />
        </>
      )}
    </div>
  );
}
