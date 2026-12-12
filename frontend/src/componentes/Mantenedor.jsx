import { useState } from "react";
import { api } from "../api.js";
import { usarCarga } from "../usarCarga.js";
import Aviso from "./Aviso.jsx";
import Formulario from "./Formulario.jsx";
import Tabla from "./Tabla.jsx";

function sinNulos(objeto) {
  return Object.fromEntries(Object.entries(objeto).map(([k, v]) => [k, v ?? ""]));
}

// Pantalla genérica de "listar, crear, editar y dar de baja" sobre una ruta del sistema.
// Cada pantalla solo dice qué ruta, qué columnas y qué campos tiene.
export default function Mantenedor({
  ruta,
  idClave,
  singular,
  columnas,
  campos,
  camposEditar,
  vacio = {},
  aCuerpo = (v) => v,
  aCuerpoEditar,
  desdeFila = (f) => f,
  filtroActivo = false,
  mostrarEstado = filtroActivo,
  paginado = false,
  buscable = false,
  permitirEditar = true,
  permitirBaja = true,
  despuesDeCrear,
  alCambiar,
  acciones,
}) {
  const [verBajas, setVerBajas] = useState(false);
  const [escrito, setEscrito] = useState("");
  const [busqueda, setBusqueda] = useState("");
  const [pagina, setPagina] = useState(1);
  const [formulario, setFormulario] = useState(null);
  const [ocupado, setOcupado] = useState(false);
  const [mensaje, setMensaje] = useState(null);

  const consulta = {};
  if (filtroActivo) consulta.activo = !verBajas;
  if (buscable && busqueda) consulta.q = busqueda;
  if (paginado) {
    consulta.pagina = pagina;
    consulta.porPagina = 10;
  }
  const { datos, error, cargando, recargar } = usarCarga(ruta, consulta);

  const filas = paginado ? datos?.datos : datos;
  const total = datos?.paginacion?.total ?? 0;
  const hayAnterior = pagina > 1;
  const haySiguiente = paginado && pagina * 10 < total;

  const columnasFinales = mostrarEstado
    ? [...columnas, { titulo: "Estado", ver: (f) => (f.activo ? "Activo" : "De baja") }]
    : columnas;

  function nuevo() {
    setMensaje(null);
    setFormulario({ id: null, valores: { ...vacio } });
  }

  function editar(fila) {
    setMensaje(null);
    setFormulario({ id: fila[idClave], valores: sinNulos(desdeFila(fila)) });
  }

  function cambiar(clave, valor) {
    setFormulario((f) => ({ ...f, valores: { ...f.valores, [clave]: valor } }));
  }

  async function guardar() {
    const esNuevo = formulario.id === null;
    setOcupado(true);
    setMensaje(null);
    try {
      if (esNuevo) {
        const respuesta = await api(ruta, { metodo: "POST", cuerpo: aCuerpo(formulario.valores) });
        setMensaje({
          tipo: "ok",
          texto: (despuesDeCrear && despuesDeCrear(respuesta)) || "Creado correctamente.",
        });
      } else {
        const convertir = aCuerpoEditar || aCuerpo;
        await api(`${ruta}/${formulario.id}`, {
          metodo: "PUT",
          cuerpo: convertir(formulario.valores),
        });
        setMensaje({ tipo: "ok", texto: "Cambios guardados." });
      }
      setFormulario(null);
      recargar();
      if (alCambiar) alCambiar();
    } catch (e) {
      setMensaje({ tipo: "error", texto: e.message });
    } finally {
      setOcupado(false);
    }
  }

  async function darDeBaja(fila) {
    if (!window.confirm(`¿Dar de baja este registro (${singular} ${fila[idClave]})?`)) return;
    setMensaje(null);
    try {
      await api(`${ruta}/${fila[idClave]}`, { metodo: "DELETE" });
      setMensaje({ tipo: "ok", texto: "Dado de baja." });
      recargar();
      if (alCambiar) alCambiar();
    } catch (e) {
      setMensaje({ tipo: "error", texto: e.message });
    }
  }

  const camposActuales =
    formulario && formulario.id !== null && camposEditar ? camposEditar : campos;

  return (
    <div>
      <div className="herramientas">
        <button className="primario ancho-auto" onClick={nuevo}>
          Nuevo {singular}
        </button>
        {buscable && (
          <form
            className="busqueda"
            onSubmit={(e) => {
              e.preventDefault();
              setPagina(1);
              setBusqueda(escrito);
            }}
          >
            <input
              placeholder="Buscar..."
              value={escrito}
              onChange={(e) => setEscrito(e.target.value)}
            />
            <button className="neutro">Buscar</button>
          </form>
        )}
        {filtroActivo && (
          <label className="casilla">
            <input
              type="checkbox"
              checked={verBajas}
              onChange={(e) => {
                setPagina(1);
                setVerBajas(e.target.checked);
              }}
            />
            <span>Ver solo los dados de baja</span>
          </label>
        )}
      </div>

      {mensaje && <Aviso tipo={mensaje.tipo}>{mensaje.texto}</Aviso>}
      <Aviso>{error}</Aviso>

      {formulario && (
        <div className="tarjeta formulario-caja">
          <h3>
            {formulario.id === null ? `Nuevo ${singular}` : `Editar ${singular} ${formulario.id}`}
          </h3>
          <Formulario
            campos={camposActuales}
            valores={formulario.valores}
            alCambiar={cambiar}
            alEnviar={guardar}
            ocupado={ocupado}
            alCancelar={() => setFormulario(null)}
          />
        </div>
      )}

      {cargando && !filas ? (
        <p className="vacio">Cargando...</p>
      ) : (
        <Tabla
          columnas={columnasFinales}
          filas={filas}
          acciones={(fila) => (
            <>
              {acciones && acciones(fila)}
              {permitirEditar && (
                <button className="pequeno" onClick={() => editar(fila)}>
                  Editar
                </button>
              )}
              {permitirBaja && fila.activo !== false && (
                <button className="pequeno peligro" onClick={() => darDeBaja(fila)}>
                  Dar de baja
                </button>
              )}
            </>
          )}
        />
      )}

      {paginado && total > 0 && (
        <div className="paginacion">
          <button className="neutro" disabled={!hayAnterior} onClick={() => setPagina(pagina - 1)}>
            Anterior
          </button>
          <span>
            Página {pagina} · {total} en total
          </span>
          <button className="neutro" disabled={!haySiguiente} onClick={() => setPagina(pagina + 1)}>
            Siguiente
          </button>
        </div>
      )}
    </div>
  );
}
