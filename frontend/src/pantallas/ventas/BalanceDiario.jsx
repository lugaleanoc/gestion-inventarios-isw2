import { useState } from "react";
import { usarCarga } from "../../usarCarga.js";
import { hoy, moneda } from "../../formato.js";
import { CANALES, MEDIOS_PAGO } from "../../etiquetas.js";
import { usarLocales } from "../../datos.js";
import Aviso from "../../componentes/Aviso.jsx";
import Filtro from "../../componentes/Filtro.jsx";
import Tabla from "../../componentes/Tabla.jsx";

export default function BalanceDiario() {
  const locales = usarLocales();
  const [localId, setLocalId] = useState("");
  const [fecha, setFecha] = useState(hoy());
  const { datos, error } = usarCarga("/api/balance/diario", { localId, fecha });

  const filas = [...MEDIOS_PAGO, { valor: "total", texto: "Total" }];

  return (
    <div>
      <div className="filtros">
        <Filtro etiqueta="Local (vacío = toda la empresa)" valor={localId} alCambiar={setLocalId} opciones={locales.opciones} />
        <Filtro etiqueta="Fecha" tipo="date" valor={fecha} alCambiar={setFecha} />
      </div>
      <Aviso>{error}</Aviso>
      {datos && (
        <>
          <Tabla
            columnas={[
              { titulo: "Medio de pago", ver: (f) => f.texto },
              { titulo: "Ingresos", ver: (f) => moneda(datos.ingresos?.[f.valor]) },
              { titulo: "Egresos", ver: (f) => moneda(datos.egresos?.[f.valor]) },
              { titulo: "Ajustes", ver: (f) => moneda(datos.ajustes?.[f.valor]) },
              { titulo: "Disponible", ver: (f) => <strong>{moneda(datos.disponible?.[f.valor])}</strong> },
            ]}
            filas={filas}
          />
          <h4>Ventas por canal</h4>
          <div className="rejilla">
            {CANALES.map((c) => (
              <div className="tarjeta indicador" key={c.valor}>
                <span className="suave">{c.texto}</span>
                <strong>{moneda(datos.ventasPorCanal?.[c.valor] ?? 0)}</strong>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
