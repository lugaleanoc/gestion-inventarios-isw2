import Mantenedor from "../../componentes/Mantenedor.jsx";

const ROLES = [
  { valor: "administrador", texto: "Administrador" },
  { valor: "vendedor", texto: "Vendedor" },
  { valor: "encargado_bodega", texto: "Encargado de bodega" },
];

const CAMPOS_NUEVO = [
  { clave: "nombre", etiqueta: "Nombre", requerido: true },
  { clave: "correo", etiqueta: "Correo", tipo: "email", requerido: true },
  { clave: "contrasena", etiqueta: "Contraseña", tipo: "password", requerido: true },
  { clave: "rol", etiqueta: "Rol", opciones: ROLES, requerido: true },
];

const CAMPOS_EDITAR = [
  { clave: "nombre", etiqueta: "Nombre", requerido: true },
  { clave: "rol", etiqueta: "Rol", opciones: ROLES, requerido: true },
];

export default function Usuarios() {
  return (
    <Mantenedor
      ruta="/api/usuarios"
      idClave="usuarioId"
      singular="usuario"
      filtroActivo
      paginado
      columnas={[
        { titulo: "Id", ver: (f) => f.usuarioId },
        { titulo: "Nombre", ver: (f) => f.nombre },
        { titulo: "Correo", ver: (f) => f.correo },
        { titulo: "Rol", ver: (f) => f.rol },
      ]}
      campos={CAMPOS_NUEVO}
      camposEditar={CAMPOS_EDITAR}
      vacio={{ nombre: "", correo: "", contrasena: "", rol: "vendedor" }}
      aCuerpo={(v) => ({
        nombre: v.nombre.trim(),
        correo: v.correo.trim(),
        contrasena: v.contrasena,
        rol: v.rol,
      })}
      aCuerpoEditar={(v) => ({ nombre: v.nombre.trim(), rol: v.rol })}
    />
  );
}
