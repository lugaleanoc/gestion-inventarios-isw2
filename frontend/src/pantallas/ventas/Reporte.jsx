import { useState } from "react";
import { usarCarga } from "../../usarCarga.js";
import { hoy, inicioDeMes, moneda } from "../../formato.js";
import { usarLocales } from "../../datos.js";
import Aviso from "../../componentes/Aviso.jsx";
import Filtro from "../../componentes/Filtro.jsx";
import Tabla from "../../componentes/Tabla.jsx";

export default function Reporte() {
  const locales = usarLocales();
  const [filtros, setFiltros] = useState({ localId: "", fechaDesde: inicioDeMes(), fechaHasta: hoy() });
  const { datos, error } = usarCarga("/api/balance/reporte", filtros);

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
          <Tabla
            columnas={[
              { titulo: "Fecha", ver: (f) => f.fecha },
              { titulo: "Local", ver: (f) => locales.nombre(f.localId) },
              { titulo: "Ingresos", ver: (f) => moneda(f.ingresos?.total) },
              { titulo: "Egresos", ver: (f) => moneda(f.egresos?.total) },
              { titulo: "Ajustes", ver: (f) => moneda(f.ajustes?.total) },
              { titulo: "Disponible", ver: (f) => <strong>{moneda(f.disponible?.total)}</strong> },
            ]}
            filas={datos.balances}
            vacio="No hay balances en este período."
          />
          {datos.totales && (
            <>
              <h4>Disponible del período por medio de pago</h4>
              <div className="rejilla">
                {[
                  ["Efectivo", datos.totales.efectivo],
                  ["Tarjeta", datos.totales.tarjeta],
                  ["QR", datos.totales.qr],
                  ["Total", datos.totales.total],
                ].map(([titulo, valor]) => (
                  <div className="tarjeta indicador" key={titulo}>
                    <span className="suave">{titulo}</span>
                    <strong>{moneda(valor)}</strong>
                  </div>
                ))}
              </div>
            </>
          )}
        </>
      )}
    </div>
  );
}
