import { useEffect, useState } from "react";
import { api } from "../../api.js";
import { usarCarga } from "../../usarCarga.js";
import { fechaCorta } from "../../formato.js";
import Aviso from "../../componentes/Aviso.jsx";
import Formulario from "../../componentes/Formulario.jsx";

const CAMPOS = [
  { clave: "nombre", etiqueta: "Nombre de la empresa", requerido: true },
  { clave: "stockMinimoPorDefecto", etiqueta: "Stock mínimo por defecto", tipo: "number", min: 0, requerido: true },
];

export default function Empresa() {
  const { datos, error, recargar } = usarCarga("/api/configuracion/empresa");
  const [valores, setValores] = useState({ nombre: "", stockMinimoPorDefecto: "" });
  const [mensaje, setMensaje] = useState(null);
  const [ocupado, setOcupado] = useState(false);

  useEffect(() => {
    if (datos) {
      setValores({
        nombre: datos.nombre,
        stockMinimoPorDefecto: String(datos.stockMinimoPorDefecto ?? ""),
      });
    }
  }, [datos]);

  async function guardar() {
    setOcupado(true);
    setMensaje(null);
    try {
      await api("/api/configuracion/empresa", {
        metodo: "PUT",
        cuerpo: {
          nombre: valores.nombre.trim(),
          stockMinimoPorDefecto: Number(valores.stockMinimoPorDefecto),
        },
      });
      setMensaje({ tipo: "ok", texto: "Cambios guardados." });
      recargar();
    } catch (e) {
      setMensaje({ tipo: "error", texto: e.message });
    } finally {
      setOcupado(false);
    }
  }

  return (
    <div className="tarjeta formulario-caja">
      <Aviso>{error}</Aviso>
      {datos && (
        <p className="suave">
          NIT {datos.nit} · creada el {fechaCorta(datos.fechaCreacion)}
        </p>
      )}
      {mensaje && <Aviso tipo={mensaje.tipo}>{mensaje.texto}</Aviso>}
      <Formulario
        campos={CAMPOS}
        valores={valores}
        alCambiar={(k, v) => setValores({ ...valores, [k]: v })}
        alEnviar={guardar}
        ocupado={ocupado}
      />
    </div>
  );
}
