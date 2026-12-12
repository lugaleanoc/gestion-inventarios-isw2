import { useState } from "react";
import { api } from "../../api.js";
import { moneda } from "../../formato.js";
import { CANALES, ESTADOS_BALANCE, ESTADOS_VENTA, MEDIOS_PAGO, texto } from "../../etiquetas.js";
import { usarBodegas, usarLocales, usarProductos } from "../../datos.js";
import Aviso from "../../componentes/Aviso.jsx";

const ITEM_VACIO = { productoId: "", cantidad: "1" };

function Opciones({ lista, vacio }) {
  return (
    <>
      {vacio && <option value="">{vacio}</option>}
      {lista.map((o) => (
        <option key={o.valor} value={o.valor}>
          {o.texto}
        </option>
      ))}
    </>
  );
}

export default function NuevaVenta() {
  const locales = usarLocales();
  const bodegas = usarBodegas();
  const productos = usarProductos();

  const [localId, setLocalId] = useState("");
  const [bodegaId, setBodegaId] = useState("");
  const [canal, setCanal] = useState("tienda_fisica");
  const [medioPago, setMedioPago] = useState("efectivo");
  const [items, setItems] = useState([{ ...ITEM_VACIO }]);
  const [ocupado, setOcupado] = useState(false);
  const [resultado, setResultado] = useState(null);
  const [error, setError] = useState("");

  const bodegasDelLocal = bodegas.lista
    .filter((b) => String(b.localId) === String(localId))
    .map((b) => ({ valor: b.bodegaId, texto: b.nombre }));
  const precios = Object.fromEntries(productos.lista.map((p) => [p.productoId, p.precio]));
  const estimado = items.reduce(
    (suma, i) => suma + (precios[i.productoId] || 0) * (Number(i.cantidad) || 0),
    0
  );

  function cambiarItem(posicion, campo, valor) {
    setItems(items.map((it, i) => (i === posicion ? { ...it, [campo]: valor } : it)));
  }

  async function registrar(evento) {
    evento.preventDefault();
    setOcupado(true);
    setError("");
    setResultado(null);

    const agrupados = {};
    for (const it of items) {
      agrupados[it.productoId] = (agrupados[it.productoId] || 0) + Number(it.cantidad);
    }
    const cuerpo = {
      localId: Number(localId),
      canal,
      medioPago,
      items: Object.entries(agrupados).map(([productoId, cantidad]) => ({
        productoId: Number(productoId),
        cantidad,
      })),
    };
    if (bodegaId !== "") cuerpo.bodegaId = Number(bodegaId);

    try {
      setResultado(await api("/api/ventas", { metodo: "POST", cuerpo }));
      setItems([{ ...ITEM_VACIO }]);
    } catch (e) {
      setError(e.message);
    } finally {
      setOcupado(false);
    }
  }

  return (
    <div>
      <form className="tarjeta formulario-caja formulario" onSubmit={registrar}>
        <h3>Registrar una venta</h3>
        <div className="rejilla-campos">
          <label className="campo">
            <span>Local *</span>
            <select
              value={localId}
              required
              onChange={(e) => {
                setLocalId(e.target.value);
                setBodegaId("");
              }}
            >
              <Opciones lista={locales.opciones.map((o) => ({ valor: o.valor, texto: o.texto }))} vacio="Elegir..." />
            </select>
          </label>
          <label className="campo">
            <span>Bodega</span>
            <select value={bodegaId} onChange={(e) => setBodegaId(e.target.value)}>
              <Opciones lista={bodegasDelLocal} vacio="Que la elija el sistema" />
            </select>
          </label>
          <label className="campo">
            <span>Canal *</span>
            <select value={canal} onChange={(e) => setCanal(e.target.value)}>
              <Opciones lista={CANALES} />
            </select>
          </label>
          <label className="campo">
            <span>Medio de pago *</span>
            <select value={medioPago} onChange={(e) => setMedioPago(e.target.value)}>
              <Opciones lista={MEDIOS_PAGO} />
            </select>
          </label>
        </div>

        <h4>Productos</h4>
        {items.map((it, i) => (
          <div className="item-venta" key={i}>
            <label className="campo">
              <span>Producto *</span>
              <select
                value={it.productoId}
                required
                onChange={(e) => cambiarItem(i, "productoId", e.target.value)}
              >
                <Opciones lista={productos.opciones} vacio="Elegir..." />
              </select>
            </label>
            <label className="campo">
              <span>Cantidad *</span>
              <input
                type="number"
                min="1"
                step="1"
                value={it.cantidad}
                required
                onChange={(e) => cambiarItem(i, "cantidad", e.target.value)}
              />
            </label>
            <button
              type="button"
              className="pequeno"
              disabled={items.length === 1}
              onClick={() => setItems(items.filter((_, n) => n !== i))}
            >
              Quitar
            </button>
          </div>
        ))}
        <div className="botones">
          <button type="button" className="neutro" onClick={() => setItems([...items, { ...ITEM_VACIO }])}>
            Agregar otro producto
          </button>
        </div>

        <p className="resumen">
          Total estimado: <strong>{moneda(estimado)}</strong> · el precio final lo fija Inventario.
        </p>
        <Aviso>{error}</Aviso>
        <div className="botones">
          <button className="primario ancho-auto" disabled={ocupado}>
            {ocupado ? "Registrando..." : "Registrar venta"}
          </button>
        </div>
      </form>

      {resultado && (
        <div className="tarjeta formulario-caja">
          <Aviso tipo="ok">
            Venta {resultado.ventaId} {texto(ESTADOS_VENTA, resultado.estado).toLowerCase()} por{" "}
            {moneda(resultado.total)}.
          </Aviso>
          <p>
            Ingreso en el balance: <strong>{texto(ESTADOS_BALANCE, resultado.estadoBalance)}</strong>
          </p>
          {resultado.estadoBalance === "pendiente" && (
            <Aviso tipo="error">
              El balance no respondió, así que el ingreso quedó pendiente. Un administrador puede
              reintentarlo desde la lista de ventas.
            </Aviso>
          )}
        </div>
      )}
    </div>
  );
}
