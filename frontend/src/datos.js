import { usarCarga } from "./usarCarga.js";

// Listas que se usan para llenar selectores y para mostrar nombres en vez de números.
// "nombre(id)" devuelve el texto de un id, o "#id" si ese registro ya no está en la lista.
function usarLista(ruta, consulta, extraer, idClave, etiqueta) {
  const { datos, error, cargando, recargar } = usarCarga(ruta, consulta);
  const lista = datos ? extraer(datos) : [];
  const textos = Object.fromEntries(lista.map((x) => [x[idClave], etiqueta(x)]));
  const nombre = (id) => (id === null || id === undefined ? "—" : textos[id] ?? `#${id}`);
  const opciones = lista.map((x) => ({ valor: x[idClave], texto: etiqueta(x) }));
  return { lista, opciones, nombre, error, cargando, recargar };
}

export const usarLocales = () =>
  usarLista("/api/configuracion/locales", { activo: true }, (d) => d, "localId", (l) => l.nombre);

export const usarCategorias = () =>
  usarLista("/api/inventario/categorias", {}, (d) => d, "categoriaId", (c) => c.nombre);

export const usarBodegas = () =>
  usarLista("/api/inventario/bodegas", { activo: true }, (d) => d, "bodegaId", (b) => b.nombre);

export const usarProductos = () =>
  usarLista(
    "/api/inventario/productos",
    { activo: true, porPagina: 100 },
    (d) => d.datos,
    "productoId",
    (p) => `${p.codigo} · ${p.nombre}`
  );

export const usarProveedores = () =>
  usarLista(
    "/api/proveedores",
    { activo: true, porPagina: 100 },
    (d) => d.datos,
    "proveedorId",
    (p) => p.nombre
  );
