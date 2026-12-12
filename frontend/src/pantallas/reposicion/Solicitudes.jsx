import { useState } from "react";
import { api } from "../../api.js";
import { usarCarga } from "../../usarCarga.js";
import { fechaHora } from "../../formato.js";
import { ESTADOS_SOLICITUD, ORIGENES_SOLICITUD, texto } from "../../etiquetas.js";
import { usarProductos, usarProveedores } from "../../datos.js";
import Aviso from "../../componentes/Aviso.jsx";
import Filtro from "../../componentes/Filtro.jsx";
import Formulario from "../../componentes/Formulario.jsx";
import Paginacion from "../../componentes/Paginacion.jsx";
import Tabla from "../../componentes/Tabla.jsx";

const POR_PAGINA = 10;

export default function Solicitudes() {
  const productos = usarProductos();
  const proveedores = usarProveedores();
  const [filtros, setFiltros] = useState({ estado: "", productoId: "", origen: "" });
  const [pagina, setPagina] = useState(1);
  const [panel, setPanel] = useState(null);
  const [ocupado, setOcupado] = useState(false);
  const [mensaje, setMensaje] = useState(null);

  const { datos, error, cargando, recargar } = usarCarga("/api/reposicion/solicitudes", {
    ...filtros,
    pagina,
    porPagina: POR_PAGINA,
  });

  function cambiar(clave, valor) {
    setPagina(1);
    setFiltros({ ...filtros, [clave]: valor });
  }

  async function ejecutar(ruta, cuerpo, exito) {
    setOcupado(true);
    setMensaje(null);
    try {
      await api(ruta, { metodo: "POST", cuerpo });
      setMensaje({ tipo: "ok", texto: exito });
      setPanel(null);
      recargar();
    } catch (e) {
      setMensaje({ tipo: "error", texto: e.message });
    } finally {
      setOcupado(false);
    }
  }

  function enviarPanel() {
    if (panel.tipo === "nueva") {
      const cuerpo = { productoId: Number(panel.productoId), cantidadSugerida: Number(panel.cantidadSugerida) };
      if (panel.observacion.trim()) cuerpo.observacion = panel.observacion.trim();
      return ejecutar("/api/reposicion/solicitudes", cuerpo, "Solicitud creada.");
    }
    const base = `/api/reposicion/solicitudes/${panel.solicitudId}`;
    if (panel.tipo === "aprobar") {
      const cuerpo = panel.cantidadAprobada === "" ? {} : { cantidadAprobada: Number(panel.cantidadAprobada) };
      return ejecutar(`${base}/aprobacion`, cuerpo, `Solicitud ${panel.solicitudId} aprobada.`);
    }
    if (panel.tipo === "rechazar") {
      return ejecutar(`${base}/rechazo`, { motivo: panel.motivo.trim() }, `Solicitud ${panel.solicitudId} rechazada.`);
    }
    const cuerpo = { solicitudId: panel.solicitudId };
    if (panel.fechaEstimadaEntrega) cuerpo.fechaEstimadaEntrega = panel.fechaEstimadaEntrega;
    return ejecutar("/api/reposicion/ordenes", cuerpo, `Orden de compra generada para la solicitud ${panel.solicitudId}.`);
  }

  const cabecera = {
    nueva: ["Nueva solicitud manual", "Pide reponer un producto aunque no haya llegado a su stock mínimo.", "Crear solicitud"],
    aprobar: ["Aprobar solicitud", "Si dejas la cantidad vacía se aprueba la sugerida.", "Aprobar"],
    rechazar: ["Rechazar solicitud", "Queda registrado el motivo.", "Rechazar"],
    orden: ["Generar orden de compra", "La solicitud pasa a «En orden».", "Generar orden"],
  };
  const camposPanel = {
    nueva: [
      { clave: "productoId", etiqueta: "Producto", requerido: true, opciones: productos.opciones },
      { clave: "cantidadSugerida", etiqueta: "Cantidad sugerida", tipo: "number", min: 1, paso: 1, requerido: true },
      { clave: "observacion", etiqueta: "Observación" },
    ],
    aprobar: [{ clave: "cantidadAprobada", etiqueta: "Cantidad aprobada", tipo: "number", min: 1, paso: 1 }],
    rechazar: [{ clave: "motivo", etiqueta: "Motivo", requerido: true }],
    orden: [{ clave: "fechaEstimadaEntrega", etiqueta: "Fecha estimada de entrega", tipo: "date" }],
  };

  return (
    <div>
      <div className="herramientas">
        <button
          className="primario ancho-auto"
          onClick={() =>
            setPanel(panel?.tipo === "nueva" ? null : { tipo: "nueva", productoId: "", cantidadSugerida: "", observacion: "" })
          }
        >
          {panel?.tipo === "nueva" ? "Ocultar formulario" : "Nueva solicitud manual"}
        </button>
      </div>
      {mensaje && <Aviso tipo={mensaje.tipo}>{mensaje.texto}</Aviso>}

      {panel && (
        <div className="tarjeta formulario-caja">
          <h3>
            {cabecera[panel.tipo][0]}
            {panel.solicitudId ? ` ${panel.solicitudId}` : ""}
          </h3>
          <p className="suave">{cabecera[panel.tipo][1]}</p>
          <Formulario
            campos={camposPanel[panel.tipo]}
            valores={panel}
            alCambiar={(k, v) => setPanel({ ...panel, [k]: v })}
            alEnviar={enviarPanel}
            ocupado={ocupado}
            textoBoton={cabecera[panel.tipo][2]}
            alCancelar={() => setPanel(null)}
          />
        </div>
      )}

      <div className="filtros">
        <Filtro etiqueta="Estado" valor={filtros.estado} alCambiar={(v) => cambiar("estado", v)} opciones={ESTADOS_SOLICITUD} />
        <Filtro etiqueta="Producto" valor={filtros.productoId} alCambiar={(v) => cambiar("productoId", v)} opciones={productos.opciones} />
        <Filtro etiqueta="Origen" valor={filtros.origen} alCambiar={(v) => cambiar("origen", v)} opciones={ORIGENES_SOLICITUD} />
      </div>
      <Aviso>{error}</Aviso>
      {cargando && !datos ? (
        <p className="vacio">Cargando...</p>
      ) : (
        <Tabla
          columnas={[
            { titulo: "Id", ver: (f) => f.solicitudId },
            { titulo: "Fecha", ver: (f) => fechaHora(f.fechaCreacion) },
            { titulo: "Producto", ver: (f) => productos.nombre(f.productoId) },
            { titulo: "Proveedor", ver: (f) => (f.proveedorId ? proveedores.nombre(f.proveedorId) : "—") },
            { titulo: "Origen", ver: (f) => texto(ORIGENES_SOLICITUD, f.origen) },
            { titulo: "Stock al crear", ver: (f) => `${f.stockAlCrear ?? "—"} (mín. ${f.stockMinimo ?? "—"})` },
            { titulo: "Sugerida", ver: (f) => f.cantidadSugerida ?? "—" },
            { titulo: "Aprobada", ver: (f) => f.cantidadAprobada ?? "—" },
            { titulo: "Estado", ver: (f) => texto(ESTADOS_SOLICITUD, f.estado) },
            { titulo: "Motivo de rechazo", ver: (f) => f.motivoRechazo || "—" },
          ]}
          filas={datos?.datos}
          vacio="No hay solicitudes con estos filtros."
          acciones={(f) => (
            <>
              {f.estado === "pendiente" && (
                <>
                  <button
                    className="pequeno"
                    onClick={() => setPanel({ tipo: "aprobar", solicitudId: f.solicitudId, cantidadAprobada: "" })}
                  >
                    Aprobar
                  </button>
                  <button
                    className="pequeno"
                    onClick={() => setPanel({ tipo: "rechazar", solicitudId: f.solicitudId, motivo: "" })}
                  >
                    Rechazar
                  </button>
                </>
              )}
              {f.estado === "aprobada" && (
                <button
                  className="pequeno"
                  onClick={() => setPanel({ tipo: "orden", solicitudId: f.solicitudId, fechaEstimadaEntrega: "" })}
                >
                  Generar orden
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
