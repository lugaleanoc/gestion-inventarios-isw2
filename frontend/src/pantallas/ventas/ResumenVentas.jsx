import { useState } from "react";
import { usarCarga } from "../../usarCarga.js";
import { moneda } from "../../formato.js";
import { CANALES, MEDIOS_PAGO } from "../../etiquetas.js";
import { usarLocales } from "../../datos.js";
import Aviso from "../../componentes/Aviso.jsx";
import Filtro from "../../componentes/Filtro.jsx";

function Tarjeta({ titulo, valor }) {
  return (
    <div className="tarjeta indicador">
      <span className="suave">{titulo}</span>
      <strong>{valor}</strong>
    </div>
  );
}

export default function ResumenVentas() {
  const locales = usarLocales();
  const [filtros, setFiltros] = useState({ localId: "", fechaDesde: "", fechaHasta: "" });
  const { datos, error } = usarCarga("/api/ventas/resumen", filtros);

  return (
    <div>
      <div className="filtros">
        <Filtro etiqueta="Local" valor={filtros.localId} alCambiar={(v) => setFiltros({ ...filtros, localId: v })} opciones={locales.opciones} />
        <Filtro etiqueta="Desde" tipo="date" valor={filtros.fechaDesde} alCambiar={(v) => setFiltros({ ...filtros, fechaDesde: v })} />
        <Filtro etiqueta="Hasta" tipo="date" valor={filtros.fechaHasta} alCambiar={(v) => setFiltros({ ...filtros, fechaHasta: v })} />
      </div>
      <Aviso>{error}</Aviso>
      {datos && (
        <>
          <p className="suave">Solo cuenta las ventas confirmadas.</p>
          <div className="rejilla">
            <Tarjeta titulo="Total vendido" valor={moneda(datos.totalVentas)} />
            <Tarjeta titulo="Cantidad de ventas" valor={datos.cantidadVentas} />
          </div>
          <h4>Por canal</h4>
          <div className="rejilla">
            {CANALES.map((c) => (
              <Tarjeta key={c.valor} titulo={c.texto} valor={moneda(datos.porCanal?.[c.valor] ?? 0)} />
            ))}
          </div>
          <h4>Por medio de pago</h4>
          <div className="rejilla">
            {MEDIOS_PAGO.map((m) => (
              <Tarjeta key={m.valor} titulo={m.texto} valor={moneda(datos.porMedioPago?.[m.valor] ?? 0)} />
            ))}
          </div>
        </>
      )}
    </div>
  );
}
