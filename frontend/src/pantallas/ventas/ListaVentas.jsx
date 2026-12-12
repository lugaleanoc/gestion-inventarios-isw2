import { useState } from "react";
import { api } from "../../api.js";
import { usarCarga } from "../../usarCarga.js";
import { fechaHora, moneda } from "../../formato.js";
import { CANALES, ESTADOS_BALANCE, ESTADOS_VENTA, MEDIOS_PAGO, texto } from "../../etiquetas.js";
import { usarLocales, usarProductos } from "../../datos.js";
import Aviso from "../../componentes/Aviso.jsx";
import Filtro from "../../componentes/Filtro.jsx";
import Paginacion from "../../componentes/Paginacion.jsx";
import Tabla from "../../componentes/Tabla.jsx";

const POR_PAGINA = 10;

export default function ListaVentas() {
  const locales = usarLocales();
  const productos = usarProductos();
  const [filtros, setFiltros] = useState({
    localId: "",
    canal: "",
    medioPago: "",
    estado: "",
    estadoBalance: "",
    fechaDesde: "",
    fechaHasta: "",
  });
  const [pagina, setPagina] = useState(1);
  const [abierta, setAbierta] = useState(null);
  const [mensaje, setMensaje] = useState(null);

  const { datos, error, cargando, recargar } = usarCarga("/api/ventas", {
    ...filtros,
    pagina,
    porPagina: POR_PAGINA,
  });

  function cambiar(clave, valor) {
    setPagina(1);
    setFiltros({ ...filtros, [clave]: valor });
  }

  async function reintentar(venta) {
    setMensaje(null);
    try {
      await api(`/api/ventas/${venta.ventaId}/reintento-balance`, { metodo: "POST" });
      setMensaje({ tipo: "ok", texto: `El ingreso de la venta ${venta.ventaId} quedó registrado.` });
      recargar();
    } catch (e) {
      setMensaje({ tipo: "error", texto: e.message });
    }
  }

  return (
    <div>
      <div className="filtros">
        <Filtro etiqueta="Local" valor={filtros.localId} alCambiar={(v) => cambiar("localId", v)} opciones={locales.opciones} />
        <Filtro etiqueta="Canal" valor={filtros.canal} alCambiar={(v) => cambiar("canal", v)} opciones={CANALES} />
        <Filtro etiqueta="Medio de pago" valor={filtros.medioPago} alCambiar={(v) => cambiar("medioPago", v)} opciones={MEDIOS_PAGO} />
        <Filtro etiqueta="Estado" valor={filtros.estado} alCambiar={(v) => cambiar("estado", v)} opciones={ESTADOS_VENTA} />
        <Filtro etiqueta="Balance" valor={filtros.estadoBalance} alCambiar={(v) => cambiar("estadoBalance", v)} opciones={ESTADOS_BALANCE} />
        <Filtro etiqueta="Desde" tipo="date" valor={filtros.fechaDesde} alCambiar={(v) => cambiar("fechaDesde", v)} />
        <Filtro etiqueta="Hasta" tipo="date" valor={filtros.fechaHasta} alCambiar={(v) => cambiar("fechaHasta", v)} />
      </div>
      {mensaje && <Aviso tipo={mensaje.tipo}>{mensaje.texto}</Aviso>}
      <Aviso>{error}</Aviso>

      {abierta && (
        <div className="tarjeta formulario-caja">
          <div className="herramientas">
            <h3>Venta {abierta.ventaId}</h3>
            <button className="neutro" onClick={() => setAbierta(null)}>
              Cerrar
            </button>
          </div>
          <Tabla
            columnas={[
              { titulo: "Producto", ver: (f) => productos.nombre(f.productoId) },
              { titulo: "Cantidad", ver: (f) => f.cantidad },
              { titulo: "Precio unitario", ver: (f) => moneda(f.precioUnitario) },
              { titulo: "Subtotal", ver: (f) => moneda(f.subtotal) },
            ]}
            filas={abierta.items}
          />
        </div>
      )}

      {cargando && !datos ? (
        <p className="vacio">Cargando...</p>
      ) : (
        <Tabla
          columnas={[
            { titulo: "Id", ver: (f) => f.ventaId },
            { titulo: "Fecha", ver: (f) => fechaHora(f.fechaHora) },
            { titulo: "Local", ver: (f) => locales.nombre(f.localId) },
            { titulo: "Canal", ver: (f) => texto(CANALES, f.canal) },
            { titulo: "Pago", ver: (f) => texto(MEDIOS_PAGO, f.medioPago) },
            { titulo: "Total", ver: (f) => moneda(f.total) },
            { titulo: "Estado", ver: (f) => texto(ESTADOS_VENTA, f.estado) },
            { titulo: "Balance", ver: (f) => texto(ESTADOS_BALANCE, f.estadoBalance) },
          ]}
          filas={datos?.datos}
          vacio="No hay ventas con estos filtros."
          acciones={(venta) => (
            <>
              <button className="pequeno" onClick={() => setAbierta(venta)}>
                Detalle
              </button>
              {venta.estado === "confirmada" && venta.estadoBalance === "pendiente" && (
                <button className="pequeno" onClick={() => reintentar(venta)}>
                  Reintentar balance
                </button>
              )}
            </>
          )}
        />
      )}
      <Paginacion pagina={pagina} porPagina={POR_PAGINA} total={datos?.paginacion?.total} alCambiar={setPagina} />
    </div>
  );
}
