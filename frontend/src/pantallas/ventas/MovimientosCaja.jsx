import { useState } from "react";
import { api } from "../../api.js";
import { usarCarga } from "../../usarCarga.js";
import { fechaHora, moneda } from "../../formato.js";
import { MEDIOS_PAGO, ORIGENES_BALANCE, TIPOS_BALANCE, texto } from "../../etiquetas.js";
import { usarLocales } from "../../datos.js";
import Aviso from "../../componentes/Aviso.jsx";
import Filtro from "../../componentes/Filtro.jsx";
import Formulario from "../../componentes/Formulario.jsx";
import Paginacion from "../../componentes/Paginacion.jsx";
import Tabla from "../../componentes/Tabla.jsx";

const POR_PAGINA = 10;
const NUEVO_VACIO = { localId: "", tipo: "ingreso", medioPago: "efectivo", monto: "", concepto: "" };

export default function MovimientosCaja() {
  const locales = usarLocales();
  const [filtros, setFiltros] = useState({
    localId: "",
    tipo: "",
    origen: "",
    medioPago: "",
    fechaDesde: "",
    fechaHasta: "",
  });
  const [pagina, setPagina] = useState(1);
  const [abierto, setAbierto] = useState(false);
  const [nuevo, setNuevo] = useState(NUEVO_VACIO);
  const [ajuste, setAjuste] = useState(null);
  const [ocupado, setOcupado] = useState(false);
  const [mensaje, setMensaje] = useState(null);

  const { datos, error, cargando, recargar } = usarCarga("/api/balance/movimientos", {
    ...filtros,
    pagina,
    porPagina: POR_PAGINA,
  });

  function cambiar(clave, valor) {
    setPagina(1);
    setFiltros({ ...filtros, [clave]: valor });
  }

  async function registrar() {
    setOcupado(true);
    setMensaje(null);
    try {
      await api("/api/balance/movimientos", {
        metodo: "POST",
        cuerpo: {
          localId: Number(nuevo.localId),
          tipo: nuevo.tipo,
          medioPago: nuevo.medioPago,
          monto: Number(nuevo.monto),
          concepto: nuevo.concepto.trim(),
        },
      });
      setMensaje({ tipo: "ok", texto: "Movimiento registrado." });
      setNuevo({ ...NUEVO_VACIO, localId: nuevo.localId });
      recargar();
    } catch (e) {
      setMensaje({ tipo: "error", texto: e.message });
    } finally {
      setOcupado(false);
    }
  }

  async function ajustar() {
    setOcupado(true);
    setMensaje(null);
    try {
      await api(`/api/balance/movimientos/${ajuste.movimientoId}/ajustes`, {
        metodo: "POST",
        cuerpo: { monto: Number(ajuste.monto), motivo: ajuste.motivo.trim() },
      });
      setMensaje({ tipo: "ok", texto: `Ajuste registrado sobre el movimiento ${ajuste.movimientoId}.` });
      setAjuste(null);
      recargar();
    } catch (e) {
      setMensaje({ tipo: "error", texto: e.message });
    } finally {
      setOcupado(false);
    }
  }

  const camposNuevo = [
    { clave: "localId", etiqueta: "Local", requerido: true, opciones: locales.opciones },
    { clave: "tipo", etiqueta: "Tipo", requerido: true, opciones: TIPOS_BALANCE.slice(0, 2) },
    { clave: "medioPago", etiqueta: "Medio de pago", requerido: true, opciones: MEDIOS_PAGO },
    { clave: "monto", etiqueta: "Monto", tipo: "number", min: 1, paso: "any", requerido: true },
    { clave: "concepto", etiqueta: "Concepto", requerido: true },
  ];
  const camposAjuste = [
    { clave: "monto", etiqueta: "Monto del ajuste (negativo resta)", tipo: "number", paso: "any", requerido: true },
    { clave: "motivo", etiqueta: "Motivo", requerido: true },
  ];

  return (
    <div>
      <div className="herramientas">
        <button className="primario ancho-auto" onClick={() => setAbierto(!abierto)}>
          {abierto ? "Ocultar formulario" : "Registrar ingreso o egreso"}
        </button>
      </div>
      {mensaje && <Aviso tipo={mensaje.tipo}>{mensaje.texto}</Aviso>}

      {abierto && (
        <div className="tarjeta formulario-caja">
          <h3>Ingreso o egreso manual</h3>
          <p className="suave">Por ejemplo el pago de un domicilio (egreso) o la base de caja (ingreso).</p>
          <Formulario
            campos={camposNuevo}
            valores={nuevo}
            alCambiar={(k, v) => setNuevo({ ...nuevo, [k]: v })}
            alEnviar={registrar}
            ocupado={ocupado}
            textoBoton="Registrar"
          />
        </div>
      )}

      {ajuste && (
        <div className="tarjeta formulario-caja">
          <h3>Ajustar el movimiento {ajuste.movimientoId}</h3>
          <p className="suave">
            Los movimientos no se editan: un error se corrige con un ajuste que queda ligado al original.
          </p>
          <Formulario
            campos={camposAjuste}
            valores={ajuste}
            alCambiar={(k, v) => setAjuste({ ...ajuste, [k]: v })}
            alEnviar={ajustar}
            ocupado={ocupado}
            textoBoton="Registrar ajuste"
            alCancelar={() => setAjuste(null)}
          />
        </div>
      )}

      <h3>Movimientos</h3>
      <div className="filtros">
        <Filtro etiqueta="Local" valor={filtros.localId} alCambiar={(v) => cambiar("localId", v)} opciones={locales.opciones} />
        <Filtro etiqueta="Tipo" valor={filtros.tipo} alCambiar={(v) => cambiar("tipo", v)} opciones={TIPOS_BALANCE} />
        <Filtro etiqueta="Origen" valor={filtros.origen} alCambiar={(v) => cambiar("origen", v)} opciones={ORIGENES_BALANCE} />
        <Filtro etiqueta="Medio de pago" valor={filtros.medioPago} alCambiar={(v) => cambiar("medioPago", v)} opciones={MEDIOS_PAGO} />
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
            { titulo: "Local", ver: (f) => locales.nombre(f.localId) },
            { titulo: "Tipo", ver: (f) => texto(TIPOS_BALANCE, f.tipo) },
            { titulo: "Origen", ver: (f) => texto(ORIGENES_BALANCE, f.origen) },
            { titulo: "Pago", ver: (f) => texto(MEDIOS_PAGO, f.medioPago) },
            { titulo: "Monto", ver: (f) => moneda(f.monto) },
            { titulo: "Concepto", ver: (f) => f.concepto || "—" },
            { titulo: "Venta", ver: (f) => f.ventaId ?? "—" },
            { titulo: "Corrige a", ver: (f) => f.ajustaA ?? "—" },
          ]}
          filas={datos?.datos}
          vacio="No hay movimientos con estos filtros."
          acciones={(fila) =>
            fila.tipo !== "ajuste" && (
              <button
                className="pequeno"
                onClick={() => setAjuste({ movimientoId: fila.movimientoId, monto: "", motivo: "" })}
              >
                Ajustar
              </button>
            )
          }
        />
      )}
      <Paginacion pagina={pagina} porPagina={POR_PAGINA} total={datos?.paginacion?.total} alCambiar={setPagina} />
    </div>
  );
}
