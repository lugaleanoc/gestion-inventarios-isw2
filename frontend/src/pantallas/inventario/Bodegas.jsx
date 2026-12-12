import Mantenedor from "../../componentes/Mantenedor.jsx";
import { usarLocales } from "../../datos.js";

export default function Bodegas() {
  const locales = usarLocales();
  const campos = [
    { clave: "nombre", etiqueta: "Nombre", requerido: true },
    { clave: "localId", etiqueta: "Local", requerido: true, opciones: locales.opciones },
  ];

  return (
    <div>
      {locales.lista.length === 0 && !locales.cargando && (
        <p className="suave">
          Para crear una bodega primero hace falta un local (Configuración &gt; Locales).
        </p>
      )}
      <Mantenedor
        ruta="/api/inventario/bodegas"
        idClave="bodegaId"
        singular="bodega"
        filtroActivo
        columnas={[
          { titulo: "Id", ver: (f) => f.bodegaId },
          { titulo: "Nombre", ver: (f) => f.nombre },
          { titulo: "Local", ver: (f) => locales.nombre(f.localId) },
        ]}
        campos={campos}
        vacio={{ nombre: "", localId: "" }}
        aCuerpo={(v) => ({ nombre: v.nombre.trim(), localId: Number(v.localId) })}
      />
    </div>
  );
}
