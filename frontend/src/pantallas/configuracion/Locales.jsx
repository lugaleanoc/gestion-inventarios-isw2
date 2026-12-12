import Mantenedor from "../../componentes/Mantenedor.jsx";

const CAMPOS = [
  { clave: "nombre", etiqueta: "Nombre", requerido: true },
  { clave: "direccion", etiqueta: "Dirección" },
  { clave: "ciudad", etiqueta: "Ciudad" },
];

function aCuerpo(v) {
  const cuerpo = { nombre: v.nombre.trim() };
  if (v.direccion) cuerpo.direccion = v.direccion;
  if (v.ciudad) cuerpo.ciudad = v.ciudad;
  return cuerpo;
}

export default function Locales() {
  return (
    <Mantenedor
      ruta="/api/configuracion/locales"
      idClave="localId"
      singular="local"
      filtroActivo
      columnas={[
        { titulo: "Id", ver: (f) => f.localId },
        { titulo: "Nombre", ver: (f) => f.nombre },
        { titulo: "Dirección", ver: (f) => f.direccion || "—" },
        { titulo: "Ciudad", ver: (f) => f.ciudad || "—" },
      ]}
      campos={CAMPOS}
      vacio={{ nombre: "", direccion: "", ciudad: "" }}
      aCuerpo={aCuerpo}
    />
  );
}
