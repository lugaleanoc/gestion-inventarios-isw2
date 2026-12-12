import { useState } from "react";
import { api } from "../../api.js";
import { usarCarga } from "../../usarCarga.js";
import { fechaCorta, fechaHora } from "../../formato.js";
import { ESTADOS_ORDEN, texto } from "../../etiquetas.js";
import { usarBodegas, usarProductos, usarProveedores } from "../../datos.js";
import Aviso from "../../componentes/Aviso.jsx";
import Filtro from "../../componentes/Filtro.jsx";
import Formulario from "../../componentes/Formulario.jsx";
import Paginacion from "../../componentes/Paginacion.jsx";
import Tabla from "../../componentes/Tabla.jsx";

const POR_PAGINA = 10;

export default function Ordenes() {
  const productos = usarProductos();
  const proveedores = usarProveedores();
  const bodegas = usarBodegas();
  const [filtros, setFiltros] = useState({ estado: "", proveedorId: "" });
  const [pagina, setPagina] = useState(1);
  const [panel, setPanel] = useState(null);
  const [ocupado, setOcupado] = useState(false);
  const [mensaje, setMensaje] = useState(null);

  const { datos, error, cargando, recargar } = usarCarga("/api/reposicion/ordenes", {
    ...filtros,
    pagina,
    porPagina: POR_PAGINA,
  });

  function cambiar(clave, valor) {
    setPagina(1);
    setFiltros({ ...filtros, [clave]: valor });
  }

  async function enviar() {
    setOcupado(true);
    setMensaje(null);
    try {
      const base = `/api/reposicion/ordenes/${panel.ordenId}`;
      if (panel.tipo === "recepcion") {
        await api(`${base}/recepcion`, {
          metodo: "POST",
          cuerpo: { bodegaId: Number(panel.bodegaId), cantidadRecibida: Number(panel.cantidadRecibida) },
        });
        setMensaje({ tipo: "ok", texto: `Orden ${panel.ordenId} recibida: el stock ya se sumó en Inventario.` });
      } else {
        await api(`${base}/cancelacion`, { metodo: "POST", cuerpo: { motivo: panel.motivo.trim() } });
        setMensaje({ tipo: "ok", texto: `Orden ${panel.ordenId} cancelada: la solicitud vuelve a «Aprobada».` });
      }
      setPanel(null);
      recargar();
    } catch (e) {
      setMensaje({ tipo: "error", texto: e.message });
    } finally {
      setOcupado(false);
    }
  }

  return (
    <div>
      {mensaje && <Aviso tipo={mensaje.tipo}>{mensaje.texto}</Aviso>}

      {panel && (
        <div className="tarjeta formulario-caja">
          <h3>
            {panel.tipo === "recepcion" ? "Registrar recepción" : "Cancelar orden"} {panel.ordenId}
          </h3>
          <p className="suave">
            {panel.tipo === "recepcion"
              ? "Suma la mercancía al stock de la bodega elegida. Si Inventario no responde no se registra y puedes repetirlo."
              : "Solo se pueden cancelar órdenes emitidas."}
          </p>
          <Formulario
            campos={
              panel.tipo === "recepcion"
                ? [
                    { clave: "bodegaId", etiqueta: "Bodega", requerido: true, opciones: bodegas.opciones },
                    { clave: "cantidadRecibida", etiqueta: "Cantidad recibida", tipo: "number", min: 1, paso: 1, requerido: true },
                  ]
                : [{ clave: "motivo", etiqueta: "Motivo", requerido: true }]
            }
            valores={panel}
            alCambiar={(k, v) => setPanel({ ...panel, [k]: v })}
            alEnviar={enviar}
            ocupado={ocupado}
            textoBoton={panel.tipo === "recepcion" ? "Registrar recepción" : "Cancelar orden"}
            alCancelar={() => setPanel(null)}
          />
        </div>
      )}

      <div className="filtros">
        <Filtro etiqueta="Estado" valor={filtros.estado} alCambiar={(v) => cambiar("estado", v)} opciones={ESTADOS_ORDEN} />
        <Filtro etiqueta="Proveedor" valor={filtros.proveedorId} alCambiar={(v) => cambiar("proveedorId", v)} opciones={proveedores.opciones} />
      </div>
      <Aviso>{error}</Aviso>
      {cargando && !datos ? (
        <p className="vacio">Cargando...</p>
      ) : (
        <Tabla
          columnas={[
            { titulo: "Orden", ver: (f) => f.ordenId },
            { titulo: "Solicitud", ver: (f) => f.solicitudId },
            { titulo: "Emitida", ver: (f) => fechaHora(f.fechaEmision) },
            { titulo: "Producto", ver: (f) => productos.nombre(f.productoId) },
            { titulo: "Proveedor", ver: (f) => proveedores.nombre(f.proveedorId) },
            { titulo: "Cantidad", ver: (f) => f.cantidad },
            { titulo: "Entrega estimada", ver: (f) => (f.fechaEstimadaEntrega ? fechaCorta(f.fechaEstimadaEntrega) : "—") },
            { titulo: "Estado", ver: (f) => texto(ESTADOS_ORDEN, f.estado) },
            {
              titulo: "Recepción",
              ver: (f) =>
                f.recepcion
                  ? `${f.recepcion.cantidadRecibida} u. en ${bodegas.nombre(f.recepcion.bodegaId)}`
                  : "—",
            },
          ]}
          filas={datos?.datos}
          vacio="No hay órdenes con estos filtros."
          acciones={(f) =>
            f.estado === "emitida" && (
              <>
                <button
                  className="pequeno"
                  onClick={() =>
                    setPanel({ tipo: "recepcion", ordenId: f.ordenId, bodegaId: "", cantidadRecibida: String(f.cantidad) })
                  }
                >
                  Recibir
                </button>
                <button className="pequeno" onClick={() => setPanel({ tipo: "cancelacion", ordenId: f.ordenId, motivo: "" })}>
                  Cancelar
                </button>
              </>
            )
          }
        />
      )}
      <Paginacion pagina={pagina} porPagina={POR_PAGINA} total={datos?.paginacion?.total} alCambiar={setPagina} />
    </div>
  );
}
