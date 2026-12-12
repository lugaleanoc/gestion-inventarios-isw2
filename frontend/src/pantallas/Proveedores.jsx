import { useState } from "react";
import { api } from "../api.js";
import { usarCarga } from "../usarCarga.js";
import { usarProductos } from "../datos.js";
import Aviso from "../componentes/Aviso.jsx";
import Formulario from "../componentes/Formulario.jsx";
import Mantenedor from "../componentes/Mantenedor.jsx";
import Tabla from "../componentes/Tabla.jsx";

const CAMPOS = [
  { clave: "nombre", etiqueta: "Nombre", requerido: true },
  { clave: "nit", etiqueta: "NIT", requerido: true },
  { clave: "contactoNombre", etiqueta: "Persona de contacto" },
  { clave: "contactoTelefono", etiqueta: "Teléfono" },
  { clave: "contactoCorreo", etiqueta: "Correo", tipo: "email" },
  { clave: "plazoEntregaDias", etiqueta: "Plazo de entrega (días)", tipo: "number", min: 0 },
  { clave: "formaPago", etiqueta: "Forma de pago" },
  { clave: "pedidoMinimo", etiqueta: "Pedido mínimo", tipo: "number", min: 0, paso: "any" },
];

const VACIO = {
  nombre: "",
  nit: "",
  contactoNombre: "",
  contactoTelefono: "",
  contactoCorreo: "",
  plazoEntregaDias: "",
  formaPago: "",
  pedidoMinimo: "",
};

function aCuerpo(v) {
  const cuerpo = { nombre: v.nombre.trim(), nit: v.nit.trim() };
  const contacto = {};
  if (v.contactoNombre) contacto.nombre = v.contactoNombre;
  if (v.contactoTelefono) contacto.telefono = v.contactoTelefono;
  if (v.contactoCorreo) contacto.correo = v.contactoCorreo;
  if (Object.keys(contacto).length) cuerpo.contacto = contacto;
  const condiciones = {};
  if (v.plazoEntregaDias !== "") condiciones.plazoEntregaDias = Number(v.plazoEntregaDias);
  if (v.formaPago) condiciones.formaPago = v.formaPago;
  if (v.pedidoMinimo !== "") condiciones.pedidoMinimo = Number(v.pedidoMinimo);
  if (Object.keys(condiciones).length) cuerpo.condiciones = condiciones;
  return cuerpo;
}

function desdeFila(f) {
  return {
    nombre: f.nombre,
    nit: f.nit,
    contactoNombre: f.contacto?.nombre,
    contactoTelefono: f.contacto?.telefono,
    contactoCorreo: f.contacto?.correo,
    plazoEntregaDias: f.condiciones?.plazoEntregaDias,
    formaPago: f.condiciones?.formaPago,
    pedidoMinimo: f.condiciones?.pedidoMinimo,
  };
}

function ProductosDelProveedor({ proveedor, alCerrar }) {
  const ruta = `/api/proveedores/${proveedor.proveedorId}/productos`;
  const { datos, error, recargar } = usarCarga(ruta);
  const productos = usarProductos();
  const camposAsociacion = [
    { clave: "productoId", etiqueta: "Producto", requerido: true, opciones: productos.opciones },
    { clave: "precioCompra", etiqueta: "Precio de compra", tipo: "number", min: 0, paso: "any" },
    { clave: "principal", etiqueta: "Es el proveedor principal de este producto", tipo: "casilla" },
  ];
  const [valores, setValores] = useState({ productoId: "", precioCompra: "", principal: false });
  const [mensaje, setMensaje] = useState(null);
  const [ocupado, setOcupado] = useState(false);

  async function asociar() {
    setOcupado(true);
    setMensaje(null);
    const cuerpo = { productoId: Number(valores.productoId), principal: Boolean(valores.principal) };
    if (valores.precioCompra !== "") cuerpo.precioCompra = Number(valores.precioCompra);
    try {
      await api(ruta, { metodo: "POST", cuerpo });
      setMensaje({ tipo: "ok", texto: "Producto asociado." });
      setValores({ productoId: "", precioCompra: "", principal: false });
      recargar();
    } catch (e) {
      setMensaje({ tipo: "error", texto: e.message });
    } finally {
      setOcupado(false);
    }
  }

  async function quitar(fila) {
    setMensaje(null);
    try {
      await api(`${ruta}/${fila.productoId}`, { metodo: "DELETE" });
      setMensaje({ tipo: "ok", texto: "Asociación quitada." });
      recargar();
    } catch (e) {
      setMensaje({ tipo: "error", texto: e.message });
    }
  }

  return (
    <div className="tarjeta formulario-caja">
      <div className="herramientas">
        <h3>Productos que surte {proveedor.nombre}</h3>
        <button className="neutro" onClick={alCerrar}>
          Cerrar
        </button>
      </div>
      {mensaje && <Aviso tipo={mensaje.tipo}>{mensaje.texto}</Aviso>}
      <Aviso>{error}</Aviso>
      <Tabla
        columnas={[
          { titulo: "Producto", ver: (f) => productos.nombre(f.productoId) },
          { titulo: "Precio de compra", ver: (f) => f.precioCompra ?? "—" },
          { titulo: "Principal", ver: (f) => (f.principal ? "Sí" : "No") },
          { titulo: "Estado", ver: (f) => (f.activo ? "Activo" : "Quitado") },
        ]}
        filas={datos}
        vacio="Este proveedor aún no tiene productos asociados."
        acciones={(fila) =>
          fila.activo !== false && (
            <button className="pequeno peligro" onClick={() => quitar(fila)}>
              Quitar
            </button>
          )
        }
      />
      <h4>Asociar un producto</h4>
      <Formulario
        campos={camposAsociacion}
        valores={valores}
        alCambiar={(k, v) => setValores({ ...valores, [k]: v })}
        alEnviar={asociar}
        ocupado={ocupado}
        textoBoton="Asociar"
      />
    </div>
  );
}

export default function Proveedores() {
  const [elegido, setElegido] = useState(null);
  return (
    <section>
      <h2>Proveedores</h2>
      {elegido && (
        <ProductosDelProveedor
          key={elegido.proveedorId}
          proveedor={elegido}
          alCerrar={() => setElegido(null)}
        />
      )}
      <Mantenedor
        ruta="/api/proveedores"
        idClave="proveedorId"
        singular="proveedor"
        filtroActivo
        paginado
        buscable
        columnas={[
          { titulo: "Id", ver: (f) => f.proveedorId },
          { titulo: "Nombre", ver: (f) => f.nombre },
          { titulo: "NIT", ver: (f) => f.nit },
          { titulo: "Contacto", ver: (f) => f.contacto?.nombre || "—" },
          { titulo: "Plazo (días)", ver: (f) => f.condiciones?.plazoEntregaDias ?? "—" },
        ]}
        campos={CAMPOS}
        vacio={VACIO}
        aCuerpo={aCuerpo}
        desdeFila={desdeFila}
        acciones={(fila) => (
          <button className="pequeno" onClick={() => setElegido(fila)}>
            Productos
          </button>
        )}
      />
    </section>
  );
}
