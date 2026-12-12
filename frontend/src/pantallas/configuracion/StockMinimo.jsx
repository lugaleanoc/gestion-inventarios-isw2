import { useState } from "react";
import { api } from "../../api.js";
import { usarCarga } from "../../usarCarga.js";
import { usarProductos } from "../../datos.js";
import Aviso from "../../componentes/Aviso.jsx";
import Formulario from "../../componentes/Formulario.jsx";
import Tabla from "../../componentes/Tabla.jsx";

export default function StockMinimo() {
  const { datos, error, recargar } = usarCarga("/api/configuracion/stock-minimo");
  const productos = usarProductos();
  const campos = [
    { clave: "productoId", etiqueta: "Producto", requerido: true, opciones: productos.opciones },
    { clave: "stockMinimo", etiqueta: "Stock mínimo", tipo: "number", min: 0, requerido: true },
  ];
  const [valores, setValores] = useState({ productoId: "", stockMinimo: "" });
  const [mensaje, setMensaje] = useState(null);
  const [ocupado, setOcupado] = useState(false);

  async function guardar() {
    setOcupado(true);
    setMensaje(null);
    try {
      await api(`/api/configuracion/stock-minimo/${valores.productoId}`, {
        metodo: "PUT",
        cuerpo: { stockMinimo: Number(valores.stockMinimo) },
      });
      setMensaje({ tipo: "ok", texto: "Stock mínimo definido." });
      setValores({ productoId: "", stockMinimo: "" });
      recargar();
    } catch (e) {
      setMensaje({ tipo: "error", texto: e.message });
    } finally {
      setOcupado(false);
    }
  }

  return (
    <div>
      <div className="tarjeta formulario-caja">
        <h3>Definir el stock mínimo de un producto</h3>
        <p className="suave">
          Los productos sin valor propio usan el de la empresa (pestaña Empresa).
        </p>
        <Formulario
          campos={campos}
          valores={valores}
          alCambiar={(k, v) => setValores({ ...valores, [k]: v })}
          alEnviar={guardar}
          ocupado={ocupado}
        />
      </div>
      {mensaje && <Aviso tipo={mensaje.tipo}>{mensaje.texto}</Aviso>}
      <Aviso>{error}</Aviso>
      <Tabla
        columnas={[
          { titulo: "Producto", ver: (f) => productos.nombre(f.productoId) },
          { titulo: "Stock mínimo", ver: (f) => f.stockMinimo },
          { titulo: "Origen", ver: (f) => (f.origen === "producto" ? "Propio" : "Por defecto") },
        ]}
        filas={datos}
        vacio="Ningún producto tiene un stock mínimo propio todavía."
      />
    </div>
  );
}
