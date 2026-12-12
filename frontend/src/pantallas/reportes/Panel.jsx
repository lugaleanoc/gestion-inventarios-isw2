import { useState } from "react";
import { usarCarga } from "../../usarCarga.js";
import { fechaHora, hoy, inicioDeMes } from "../../formato.js";
import { FUENTES } from "../../etiquetas.js";
import { usarLocales } from "../../datos.js";
import Aviso from "../../componentes/Aviso.jsx";
import Filtro from "../../componentes/Filtro.jsx";

export default function Panel({ ruta, usaLocal = false, localObligatorio = false, usaPeriodo = false, children }) {
  const locales = usarLocales();
  const [filtros, setFiltros] = useState({
    localId: "",
    fechaDesde: usaPeriodo ? inicioDeMes() : "",
    fechaHasta: usaPeriodo ? hoy() : "",
  });
  const [forzar, setForzar] = useState(false);

  const sinLocal = localObligatorio && !filtros.localId;
  const consulta = { ...filtros, refrescar: forzar ? "true" : "" };
  if (localObligatorio) delete consulta.localId;
  const { datos, error, cargando, recargar } = usarCarga(sinLocal ? null : ruta(filtros.localId), consulta);

  function cambiar(clave, valor) {
    setForzar(false);
    setFiltros({ ...filtros, [clave]: valor });
  }

  function actualizar() {
    if (forzar) recargar();
    else setForzar(true);
  }

  const caidas = datos?.fuentesNoDisponibles ?? [];

  return (
    <div>
      <div className="filtros">
        {usaLocal && (
          <Filtro
            etiqueta={localObligatorio ? "Local" : "Local (vacío = todos)"}
            valor={filtros.localId}
            alCambiar={(v) => cambiar("localId", v)}
            opciones={locales.opciones}
            sinTodos={localObligatorio}
          />
        )}
        {usaPeriodo && (
          <>
            <Filtro etiqueta="Desde" tipo="date" valor={filtros.fechaDesde} alCambiar={(v) => cambiar("fechaDesde", v)} />
            <Filtro etiqueta="Hasta" tipo="date" valor={filtros.fechaHasta} alCambiar={(v) => cambiar("fechaHasta", v)} />
          </>
        )}
        <div className="filtro">
          <span>&nbsp;</span>
          <button className="neutro" onClick={actualizar} disabled={sinLocal}>
            Actualizar ahora
          </button>
        </div>
      </div>

      {sinLocal && <p className="vacio">Elige un local para ver su información.</p>}
      <Aviso>{error}</Aviso>
      {cargando && !datos && !sinLocal && <p className="vacio">Cargando...</p>}

      {datos && !sinLocal && (
        <>
          <p className="suave meta-reporte">
            Generado: {fechaHora(datos.generadoEn)} ·{" "}
            <span className={datos.desdeCache ? "etiqueta" : "etiqueta ok"}>
              {datos.desdeCache ? "datos de la caché" : "datos recién consultados"}
            </span>
          </p>
          {caidas.length > 0 && (
            <Aviso>
              No respondió: {caidas.map((f) => FUENTES[f] ?? f).join(", ")}. Se muestran los datos que había
              disponibles o los guardados en la caché; esa parte puede estar vacía o desactualizada.
            </Aviso>
          )}
          {children(datos)}
        </>
      )}
    </div>
  );
}
