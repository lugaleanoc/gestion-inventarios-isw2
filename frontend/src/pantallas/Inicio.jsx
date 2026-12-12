import { useEffect, useState } from "react";
import { api } from "../api.js";
import Aviso from "../componentes/Aviso.jsx";

export default function Inicio({ sesion }) {
  const [estado, setEstado] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api("/health")
      .then(setEstado)
      .catch((e) => setError(e.message));
  }, []);

  const vence = new Date(sesion.venceEn).toLocaleString("es-CO");

  return (
    <section>
      <h2>Bienvenido, {sesion.usuario.nombre}</h2>
      <div className="rejilla">
        <div className="tarjeta">
          <h3>Tu sesión</h3>
          <p>Correo: {sesion.usuario.correo}</p>
          <p>Rol: {sesion.usuario.rol}</p>
          <p>Empresa: {sesion.usuario.empresaId}</p>
          <p>Vence: {vence}</p>
        </div>
        <div className="tarjeta">
          <h3>Sistema</h3>
          {estado && (
            <p>
              <span className="punto ok" /> {estado.servicio}: {estado.estado}
            </p>
          )}
          <Aviso>{error}</Aviso>
        </div>
      </div>
    </section>
  );
}
