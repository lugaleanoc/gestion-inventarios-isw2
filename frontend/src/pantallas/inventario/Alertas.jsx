import { useState } from "react";
import { usarCarga } from "../../usarCarga.js";
import { moneda } from "../../formato.js";
import { usarLocales } from "../../datos.js";
import Aviso from "../../componentes/Aviso.jsx";
import Filtro from "../../componentes/Filtro.jsx";
import Tabla from "../../componentes/Tabla.jsx";

const ESTADO = { bajo_minimo: "Bajo el mínimo", agotado: "Agotado" };

const COLUMNAS_ALERTA = [
  { titulo: "Producto", ver: (f) => f.nombre },
  { titulo: "Existencias", ver: (f) => f.stockTotal },
  { titulo: "Mínimo", ver: (f) => f.stockMinimo },
  { titulo: "Estado", ver: (f) => ESTADO[f.tipo] || f.tipo },
];

const COLUMNAS_ROTACION = [
  { titulo: "Producto", ver: (f) => f.nombre },
  { titulo: "Unidades vendidas", ver: (f) => f.unidadesSalidas },
];

function Tarjeta({ titulo, valor }) {
  return (
    <div className="tarjeta indicador">
      <span className="suave">{titulo}</span>
      <strong>{valor}</strong>
    </div>
  );
}

export default function Alertas() {
  const locales = usarLocales();
  const [filtros, setFiltros] = useState({ localId: "", fechaDesde: "", fechaHasta: "" });
  const alertas = usarCarga("/api/inventario/alertas");
  const indicadores = usarCarga("/api/inventario/indicadores", filtros);
  const ind = indicadores.datos;

  return (
    <div>
      <h3>Productos que necesitan atención</h3>
      <Aviso>{alertas.error}</Aviso>
      <Tabla
        columnas={COLUMNAS_ALERTA}
        filas={alertas.datos}
        vacio="Ningún producto está bajo el mínimo ni agotado."
      />

      <h3 className="separado">Indicadores de inventario</h3>
      <div className="filtros">
        <Filtro
          etiqueta="Local"
          valor={filtros.localId}
          alCambiar={(v) => setFiltros({ ...filtros, localId: v })}
          opciones={locales.opciones}
        />
        <Filtro etiqueta="Desde" tipo="date" valor={filtros.fechaDesde} alCambiar={(v) => setFiltros({ ...filtros, fechaDesde: v })} />
        <Filtro etiqueta="Hasta" tipo="date" valor={filtros.fechaHasta} alCambiar={(v) => setFiltros({ ...filtros, fechaHasta: v })} />
      </div>
      <Aviso>{indicadores.error}</Aviso>
      {ind && (
        <>
          <div className="rejilla">
            <Tarjeta titulo="Valor del inventario" valor={moneda(ind.valorTotal)} />
            <Tarjeta titulo="Productos" valor={ind.cantidadProductos} />
            <Tarjeta titulo="Agotados" valor={ind.productosAgotados?.length ?? 0} />
            <Tarjeta titulo="Bajo el mínimo" valor={ind.productosBajoMinimo?.length ?? 0} />
          </div>
          <div className="rejilla dos">
            <div>
              <h4>Mayor rotación</h4>
              <Tabla columnas={COLUMNAS_ROTACION} filas={ind.mayorRotacion} vacio="Sin ventas en el período." />
            </div>
            <div>
              <h4>Menor rotación</h4>
              <Tabla columnas={COLUMNAS_ROTACION} filas={ind.menorRotacion} vacio="Sin datos en el período." />
            </div>
          </div>
        </>
      )}
    </div>
  );
}
