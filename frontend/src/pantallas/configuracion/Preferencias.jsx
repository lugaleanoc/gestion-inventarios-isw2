import { useEffect, useState } from "react";
import { api } from "../../api.js";
import { usarCarga } from "../../usarCarga.js";
import Aviso from "../../componentes/Aviso.jsx";

const ALERTAS = [
  { clave: "stockMinimo", texto: "Avisar cuando un producto baje del stock mínimo" },
  { clave: "productoAgotado", texto: "Avisar cuando un producto se agote" },
  { clave: "reposicionPendiente", texto: "Avisar cuando haya reposiciones pendientes" },
];

const METRICAS = [
  { clave: "ventas_por_canal", texto: "Ventas por canal" },
  { clave: "productos_baja_rotacion", texto: "Productos de baja rotación" },
  { clave: "productos_agotados", texto: "Productos agotados" },
  { clave: "estado_reposiciones", texto: "Estado de las reposiciones" },
  { clave: "balance_diario", texto: "Balance diario" },
  { clave: "ingresos_egresos", texto: "Ingresos y egresos" },
  { clave: "valor_inventario", texto: "Valor del inventario" },
];

const PERIODOS = [
  { valor: "hoy", texto: "Hoy" },
  { valor: "semana", texto: "Última semana" },
  { valor: "mes", texto: "Último mes" },
];

function Bloque({ titulo, children }) {
  return (
    <div className="tarjeta formulario-caja">
      <h3>{titulo}</h3>
      {children}
    </div>
  );
}

function Alertas() {
  const { datos, error, recargar } = usarCarga("/api/configuracion/alertas");
  const [valores, setValores] = useState(null);
  const [mensaje, setMensaje] = useState(null);

  useEffect(() => {
    if (datos) setValores(datos);
  }, [datos]);

  async function guardar() {
    setMensaje(null);
    try {
      await api("/api/configuracion/alertas", { metodo: "PUT", cuerpo: valores });
      setMensaje({ tipo: "ok", texto: "Alertas guardadas." });
      recargar();
    } catch (e) {
      setMensaje({ tipo: "error", texto: e.message });
    }
  }

  return (
    <Bloque titulo="Alertas">
      <Aviso>{error}</Aviso>
      {mensaje && <Aviso tipo={mensaje.tipo}>{mensaje.texto}</Aviso>}
      {valores &&
        ALERTAS.map((a) => (
          <label key={a.clave} className="casilla">
            <input
              type="checkbox"
              checked={Boolean(valores[a.clave])}
              onChange={(e) => setValores({ ...valores, [a.clave]: e.target.checked })}
            />
            <span>{a.texto}</span>
          </label>
        ))}
      <div className="botones">
        <button className="primario ancho-auto" onClick={guardar} disabled={!valores}>
          Guardar alertas
        </button>
      </div>
    </Bloque>
  );
}

function Dashboard() {
  const { datos, error, recargar } = usarCarga("/api/configuracion/dashboard");
  const locales = usarCarga("/api/configuracion/locales", { activo: true });
  const [metricas, setMetricas] = useState(null);
  const [local, setLocal] = useState("");
  const [periodo, setPeriodo] = useState("hoy");
  const [mensaje, setMensaje] = useState(null);

  useEffect(() => {
    if (datos) {
      setMetricas(datos.metricas || []);
      setLocal(String(datos.preferencias?.localPorDefecto ?? ""));
      setPeriodo(datos.preferencias?.periodoPorDefecto || "hoy");
    }
  }, [datos]);

  function alternar(clave) {
    setMetricas((actuales) =>
      actuales.includes(clave) ? actuales.filter((m) => m !== clave) : [...actuales, clave]
    );
  }

  async function guardar() {
    setMensaje(null);
    const preferencias = { periodoPorDefecto: periodo };
    if (local !== "") preferencias.localPorDefecto = Number(local);
    try {
      await api("/api/configuracion/dashboard", {
        metodo: "PUT",
        cuerpo: { metricas, preferencias },
      });
      setMensaje({ tipo: "ok", texto: "Dashboard guardado." });
      recargar();
    } catch (e) {
      setMensaje({ tipo: "error", texto: e.message });
    }
  }

  return (
    <Bloque titulo="Qué muestra el dashboard">
      <Aviso>{error}</Aviso>
      {mensaje && <Aviso tipo={mensaje.tipo}>{mensaje.texto}</Aviso>}
      {metricas &&
        METRICAS.map((m) => (
          <label key={m.clave} className="casilla">
            <input
              type="checkbox"
              checked={metricas.includes(m.clave)}
              onChange={() => alternar(m.clave)}
            />
            <span>{m.texto}</span>
          </label>
        ))}
      <div className="rejilla-campos">
        <label className="campo">
          <span>Local por defecto</span>
          <select value={local} onChange={(e) => setLocal(e.target.value)}>
            <option value="">Todos los locales</option>
            {(locales.datos || []).map((l) => (
              <option key={l.localId} value={l.localId}>
                {l.nombre}
              </option>
            ))}
          </select>
        </label>
        <label className="campo">
          <span>Período por defecto</span>
          <select value={periodo} onChange={(e) => setPeriodo(e.target.value)}>
            {PERIODOS.map((p) => (
              <option key={p.valor} value={p.valor}>
                {p.texto}
              </option>
            ))}
          </select>
        </label>
      </div>
      <div className="botones">
        <button className="primario ancho-auto" onClick={guardar} disabled={!metricas}>
          Guardar dashboard
        </button>
      </div>
    </Bloque>
  );
}

export default function Preferencias() {
  return (
    <div>
      <Alertas />
      <Dashboard />
    </div>
  );
}
