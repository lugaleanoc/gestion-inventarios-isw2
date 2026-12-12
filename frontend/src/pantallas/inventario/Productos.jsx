import Mantenedor from "../../componentes/Mantenedor.jsx";
import { moneda } from "../../formato.js";
import { usarCategorias, usarProveedores } from "../../datos.js";

export default function Productos() {
  const categorias = usarCategorias();
  const proveedores = usarProveedores();

  const campos = [
    { clave: "codigo", etiqueta: "Código", requerido: true },
    { clave: "nombre", etiqueta: "Nombre", requerido: true },
    { clave: "descripcion", etiqueta: "Descripción" },
    {
      clave: "categoriaId",
      etiqueta: "Categoría",
      requerido: true,
      opciones: categorias.lista
        .filter((c) => c.activo)
        .map((c) => ({ valor: c.categoriaId, texto: c.nombre })),
    },
    { clave: "unidadMedida", etiqueta: "Unidad de medida", requerido: true },
    { clave: "precio", etiqueta: "Precio", tipo: "number", min: 0, paso: "any", requerido: true },
    { clave: "proveedorId", etiqueta: "Proveedor (opcional)", opciones: proveedores.opciones },
  ];

  function aCuerpo(v) {
    const cuerpo = {
      codigo: v.codigo.trim(),
      nombre: v.nombre.trim(),
      categoriaId: Number(v.categoriaId),
      unidadMedida: v.unidadMedida.trim(),
      precio: Number(v.precio),
      proveedorId: v.proveedorId === "" ? null : Number(v.proveedorId),
    };
    if (v.descripcion) cuerpo.descripcion = v.descripcion;
    return cuerpo;
  }

  return (
    <div>
      {categorias.lista.length === 0 && !categorias.cargando && (
        <p className="suave">
          Para crear un producto primero hace falta una categoría (pestaña Categorías).
        </p>
      )}
      <Mantenedor
        ruta="/api/inventario/productos"
        idClave="productoId"
        singular="producto"
        filtroActivo
        paginado
        buscable
        columnas={[
          { titulo: "Id", ver: (f) => f.productoId },
          { titulo: "Código", ver: (f) => f.codigo },
          { titulo: "Nombre", ver: (f) => f.nombre },
          { titulo: "Categoría", ver: (f) => categorias.nombre(f.categoriaId) },
          { titulo: "Precio", ver: (f) => moneda(f.precio) },
          { titulo: "Unidad", ver: (f) => f.unidadMedida },
          { titulo: "Proveedor", ver: (f) => proveedores.nombre(f.proveedorId) },
        ]}
        campos={campos}
        vacio={{
          codigo: "",
          nombre: "",
          descripcion: "",
          categoriaId: "",
          unidadMedida: "unidad",
          precio: "",
          proveedorId: "",
        }}
        aCuerpo={aCuerpo}
      />
    </div>
  );
}
