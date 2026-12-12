import Mantenedor from "../../componentes/Mantenedor.jsx";

export default function TiendasWeb() {
  return (
    <Mantenedor
      ruta="/api/tiendas-web"
      idClave="tiendaId"
      singular="tienda web"
      mostrarEstado
      permitirEditar={false}
      columnas={[
        { titulo: "Id", ver: (f) => f.tiendaId },
        { titulo: "Nombre", ver: (f) => f.nombre },
        { titulo: "Cliente", ver: (f) => f.clienteId },
      ]}
      campos={[{ clave: "nombre", etiqueta: "Nombre de la tienda", requerido: true }]}
      vacio={{ nombre: "" }}
      aCuerpo={(v) => ({ nombre: v.nombre.trim() })}
      despuesDeCrear={(r) =>
        `Tienda creada. Guarda estas credenciales, la clave no se vuelve a mostrar. Cliente: ${r.clienteId} · Clave: ${r.claveSecreta}`
      }
    />
  );
}
