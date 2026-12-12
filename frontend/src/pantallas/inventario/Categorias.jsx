import Mantenedor from "../../componentes/Mantenedor.jsx";
import { usarCategorias } from "../../datos.js";

export default function Categorias() {
  const categorias = usarCategorias();
  const posiblesPadres = categorias.lista
    .filter((c) => c.activo)
    .map((c) => ({ valor: c.categoriaId, texto: c.nombre }));

  const campos = [
    { clave: "nombre", etiqueta: "Nombre", requerido: true },
    { clave: "categoriaPadreId", etiqueta: "Categoría padre (opcional)", opciones: posiblesPadres },
  ];

  return (
    <Mantenedor
      ruta="/api/inventario/categorias"
      idClave="categoriaId"
      singular="categoría"
      filtroActivo
      columnas={[
        { titulo: "Id", ver: (f) => f.categoriaId },
        { titulo: "Nombre", ver: (f) => f.nombre },
        { titulo: "Categoría padre", ver: (f) => categorias.nombre(f.categoriaPadreId) },
      ]}
      campos={campos}
      vacio={{ nombre: "", categoriaPadreId: "" }}
      aCuerpo={(v) => {
        const cuerpo = { nombre: v.nombre.trim() };
        if (v.categoriaPadreId !== "") cuerpo.categoriaPadreId = Number(v.categoriaPadreId);
        return cuerpo;
      }}
      alCambiar={categorias.recargar}
    />
  );
}
