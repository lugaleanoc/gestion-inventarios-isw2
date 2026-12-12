import { useState } from "react";
import { usarCarga } from "../../usarCarga.js";
import { usarBodegas, usarLocales, usarProductos } from "../../datos.js";
import Aviso from "../../componentes/Aviso.jsx";
import Filtro from "../../componentes/Filtro.jsx";
import Paginacion from "../../componentes/Paginacion.jsx";
import Tabla from "../../componentes/Tabla.jsx";

const POR_PAGINA = 20;

function TotalDelProducto({ productoId }) {
  const { datos, error } = usarCarga(`/api/inventario/stock/productos/${productoId}`);
  return (
    <>
      <Aviso>{error}</Aviso>
      {datos && (
        <p className="resumen">
          Existencias totales del producto en todas las bodegas: <strong>{datos.total}</strong>
        </p>
      )}
    </>
  );
}

export default function Stock() {
  const productos = usarProductos();
  const bodegas = usarBodegas();
  const locales = usarLocales();
  const [filtros, setFiltros] = useState({ productoId: "", bodegaId: "" });
  const [pagina, setPagina] = useState(1);

  const { datos, error, cargando } = usarCarga("/api/inventario/stock", {
    ...filtros,
    pagina,
    porPagina: POR_PAGINA,
  });

  function cambiar(clave, valor) {
    setPagina(1);
    setFiltros({ ...filtros, [clave]: valor });
  }

  return (
    <div>
      <div className="filtros">
        <Filtro
          etiqueta="Producto"
          valor={filtros.productoId}
          alCambiar={(v) => cambiar("productoId", v)}
          opciones={productos.opciones}
        />
        <Filtro
          etiqueta="Bodega"
          valor={filtros.bodegaId}
          alCambiar={(v) => cambiar("bodegaId", v)}
          opciones={bodegas.opciones}
        />
      </div>
      {filtros.productoId && <TotalDelProducto key={filtros.productoId} productoId={filtros.productoId} />}
      <Aviso>{error}</Aviso>
      {cargando && !datos ? (
        <p className="vacio">Cargando...</p>
      ) : (
        <Tabla
          columnas={[
            { titulo: "Producto", ver: (f) => productos.nombre(f.productoId) },
            { titulo: "Bodega", ver: (f) => bodegas.nombre(f.bodegaId) },
            { titulo: "Local", ver: (f) => locales.nombre(f.localId) },
            { titulo: "Cantidad", ver: (f) => f.cantidad },
          ]}
          filas={datos?.datos}
          vacio="No hay existencias registradas con estos filtros. Registra una entrada en la pestaña Movimientos."
        />
      )}
      <Paginacion
        pagina={pagina}
        porPagina={POR_PAGINA}
        total={datos?.paginacion?.total}
        alCambiar={setPagina}
      />
    </div>
  );
}
