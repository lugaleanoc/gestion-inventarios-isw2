import { useEffect, useState } from "react";
import { api, borrarSesion, leerSesion, registrarAlExpirar } from "./api.js";
import Acceso from "./pantallas/Acceso.jsx";
import Configuracion from "./pantallas/Configuracion.jsx";
import Dashboard from "./pantallas/Dashboard.jsx";
import Inicio from "./pantallas/Inicio.jsx";
import Inventario from "./pantallas/Inventario.jsx";
import Proveedores from "./pantallas/Proveedores.jsx";
import Reposicion from "./pantallas/Reposicion.jsx";
import Ventas from "./pantallas/Ventas.jsx";

// Cada entrada del menú es una pantalla. Las que aún no existen llevan el número
// de la etapa en la que se construyen.
const MENU = [
  { id: "inicio", titulo: "Inicio", pantalla: Inicio },
  { id: "configuracion", titulo: "Configuración", pantalla: Configuracion },
  { id: "proveedores", titulo: "Proveedores", pantalla: Proveedores },
  { id: "inventario", titulo: "Inventario", pantalla: Inventario },
  { id: "ventas", titulo: "Ventas y balance", pantalla: Ventas },
  { id: "reposicion", titulo: "Reposición", pantalla: Reposicion },
  { id: "dashboard", titulo: "Dashboard", pantalla: Dashboard },
];

export default function App() {
  const [sesion, setSesion] = useState(leerSesion());
  const [pagina, setPagina] = useState("inicio");

  useEffect(() => {
    registrarAlExpirar(() => {
      borrarSesion();
      setSesion(null);
    });
  }, []);

  useEffect(() => {
    if (!sesion) return undefined;
    const restante = Math.max(sesion.venceEn - Date.now(), 0);
    const temporizador = setTimeout(() => {
      borrarSesion();
      setSesion(null);
    }, restante);
    return () => clearTimeout(temporizador);
  }, [sesion]);

  async function salir() {
    try {
      await api("/api/auth/logout", { metodo: "POST" });
    } catch {
      // aunque el servidor no responda, la sesión local se cierra igual
    }
    borrarSesion();
    setSesion(null);
    setPagina("inicio");
  }

  if (!sesion) return <Acceso alEntrar={setSesion} />;

  const actual = MENU.find((m) => m.id === pagina && m.pantalla) || MENU[0];
  const Pantalla = actual.pantalla;

  return (
    <div className="disposicion">
      <aside className="lateral">
        <h1 className="marca">JAK Inventory</h1>
        <nav>
          {MENU.map((m) => (
            <button
              key={m.id}
              className={`enlace ${m.id === actual.id ? "activo" : ""}`}
              disabled={!m.pantalla}
              onClick={() => setPagina(m.id)}
            >
              {m.titulo}
              {!m.pantalla && <span className="etiqueta">etapa {m.etapa}</span>}
            </button>
          ))}
        </nav>
        <div className="usuario">
          <strong>{sesion.usuario.nombre}</strong>
          <span>{sesion.usuario.rol}</span>
          <button className="secundario" onClick={salir}>
            Cerrar sesión
          </button>
        </div>
      </aside>
      <main className="contenido">
        <Pantalla sesion={sesion} />
      </main>
    </div>
  );
}
