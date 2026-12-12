import { useState } from "react";
import { api } from "../../api.js";
import { usarCarga } from "../../usarCarga.js";
import { fechaHora } from "../../formato.js";
import { usarBodegas, usarProductos } from "../../datos.js";
import Aviso from "../../componentes/Aviso.jsx";
import Filtro from "../../componentes/Filtro.jsx";
import Formulario from "../../componentes/Formulario.jsx";
import Paginacion from "../../componentes/Paginacion.jsx";
import Tabla from "../../componentes/Tabla.jsx";

const POR_PAGINA = 15;

const TIPOS_MANUALES = [
  { valor: "entrada", texto: "Entrada" },
  { valor: "salida", texto: "Salida" },
  { valor: "ajuste", texto: "Ajuste (la cantidad puede ser negativa)" },
  { valor: "traslado", texto: "Traslado entre bodegas" },
  { valor: "devolucion_cliente", texto: "Devolución de un cliente" },
  { valor: "devolucion_proveedor", texto: "Devolución a un proveedor" },
];

const ETIQUETA_TIPO = {
  entrada: "Entrada",
  salida: "Salida",
  ajuste: "Ajuste",
  traslado: "Traslado",
  devolucion_cliente: "Devolución de cliente",
  devolucion_proveedor: "Devolución a proveedor",
  venta: "Venta",
  recepcion_orden: "Recepción de orden",
};

const TIPOS_FILTRO = Object.entries(ETIQUETA_TIPO).map(([valor, texto]) => ({ valor, texto }));

const NUEVO_VACIO = {
  tipo: "entrada",
  productoId: "",
  bodegaId: "",
  bodegaDestinoId: "",
  cantidad: "",
  motivo: "",
  ajustaA: "",
};

function NuevoMovimiento({ productos, bodegas, alRegistrar, alCerrar }) {
  const [valores, setValores] = useState(NUEVO_VACIO);
  const [ocupado, setOcupado] = useState(false);
  const [mensaje, setMensaje] = useState(null);

  const campos = [
    { clave: "tipo", etiqueta: "Tipo", requerido: true, opciones: TIPOS_MANUALES },
    { clave: "productoId", etiqueta: "Producto", requerido: true, opciones: productos.opciones },
    {
      clave: "bodegaId",
      etiqueta: valores.tipo === "traslado" ? "Bodega de origen" : "Bodega",
      requerido: true,
      opciones: bodegas.opciones,
    },
  ];
  if (valores.tipo === "traslado") {
    campos.push({
      clave: "bodegaDestinoId",
      etiqueta: "Bodega de destino",
      requerido: true,
      opciones: bodegas.opciones,
    });
  }
  campos.push({
    clave: "cantidad",
    etiqueta: "Cantidad",
    tipo: "number",
    paso: 1,
    min: valores.tipo === "ajuste" ? undefined : 1,
    requerido: true,
  });
  campos.push({ clave: "motivo", etiqueta: "Motivo", requerido: true });
  if (valores.tipo === "ajuste") {
    campos.push({
      clave: "ajustaA",
      etiqueta: "Id del movimiento que corrige (opcional)",
      tipo: "number",
      min: 1,
    });
  }

  async function registrar() {
    setOcupado(true);
    setMensaje(null);
    const cuerpo = {
      tipo: valores.tipo,
      productoId: Number(valores.productoId),
      bodegaId: Number(valores.bodegaId),
      cantidad: Number(valores.cantidad),
      motivo: valores.motivo.trim(),
    };
    if (valores.tipo === "traslado") cuerpo.bodegaDestinoId = Number(valores.bodegaDestinoId);
    if (valores.tipo === "ajuste" && valores.ajustaA !== "") cuerpo.ajustaA = Number(valores.ajustaA);
    try {
      const m = await api("/api/inventario/movimientos", { metodo: "POST", cuerpo });
      setMensaje({ tipo: "ok", texto: `Movimiento ${m.movimientoId} registrado. Saldo de la bodega: ${m.saldoResultante}.` });
      setValores({ ...NUEVO_VACIO, tipo: valores.tipo, productoId: valores.productoId, bodegaId: valores.bodegaId });
      alRegistrar();
    } catch (e) {
      setMensaje({ tipo: "error", texto: e.message });
    } finally {
      setOcupado(false);
    }
  }

  return (
    <div className="tarjeta formulario-caja">
      <h3>Registrar un movimiento</h3>
      {mensaje && <Aviso tipo={mensaje.tipo}>{mensaje.texto}</Aviso>}
      <Formulario
        campos={campos}
        valores={valores}
        alCambiar={(k, v) => setValores({ ...valores, [k]: v })}
        alEnviar={registrar}
        ocupado={ocupado}
        textoBoton="Registrar"
        alCancelar={alCerrar}
      />
    </div>
  );
}

export default function Movimientos() {
  const productos = usarProductos();
  const bodegas = usarBodegas();
  const [abierto, setAbierto] = useState(false);
  const [filtros, setFiltros] = useState({
    productoId: "",
    bodegaId: "",
    tipo: "",
    fechaDesde: "",
    fechaHasta: "",
  });
  const [pagina, setPagina] = useState(1);

  const { datos, error, cargando, recargar } = usarCarga("/api/inventario/movimientos", {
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
      <div className="herramientas">
        <button className="primario ancho-auto" onClick={() => setAbierto(!abierto)}>
          {abierto ? "Ocultar formulario" : "Registrar movimiento"}
        </button>
      </div>
      {abierto && (
        <NuevoMovimiento
          productos={productos}
          bodegas={bodegas}
          alRegistrar={recargar}
          alCerrar={() => setAbierto(false)}
        />
      )}

      <h3>Kardex</h3>
      <div className="filtros">
        <Filtro etiqueta="Producto" valor={filtros.productoId} alCambiar={(v) => cambiar("productoId", v)} opciones={productos.opciones} />
        <Filtro etiqueta="Bodega" valor={filtros.bodegaId} alCambiar={(v) => cambiar("bodegaId", v)} opciones={bodegas.opciones} />
        <Filtro etiqueta="Tipo" valor={filtros.tipo} alCambiar={(v) => cambiar("tipo", v)} opciones={TIPOS_FILTRO} />
        <Filtro etiqueta="Desde" tipo="date" valor={filtros.fechaDesde} alCambiar={(v) => cambiar("fechaDesde", v)} />
        <Filtro etiqueta="Hasta" tipo="date" valor={filtros.fechaHasta} alCambiar={(v) => cambiar("fechaHasta", v)} />
      </div>
      <Aviso>{error}</Aviso>
      {cargando && !datos ? (
        <p className="vacio">Cargando...</p>
      ) : (
        <Tabla
          columnas={[
            { titulo: "Id", ver: (f) => f.movimientoId },
            { titulo: "Fecha", ver: (f) => fechaHora(f.fechaHora) },
            { titulo: "Tipo", ver: (f) => ETIQUETA_TIPO[f.tipo] || f.tipo },
            { titulo: "Producto", ver: (f) => productos.nombre(f.productoId) },
            { titulo: "Bodega", ver: (f) => bodegas.nombre(f.bodegaId) },
            { titulo: "Destino", ver: (f) => (f.bodegaDestinoId ? bodegas.nombre(f.bodegaDestinoId) : "—") },
            { titulo: "Cantidad", ver: (f) => f.cantidad },
            { titulo: "Saldo", ver: (f) => f.saldoResultante },
            { titulo: "Motivo", ver: (f) => f.motivo || "—" },
            { titulo: "Quién", ver: (f) => f.registradoPor || "—" },
            { titulo: "Referencia", ver: (f) => f.referencia || "—" },
          ]}
          filas={datos?.datos}
          vacio="No hay movimientos con estos filtros."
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
