import { useState } from "react";
import { api, guardarSesion } from "../api.js";
import Campo from "../componentes/Campo.jsx";
import Aviso from "../componentes/Aviso.jsx";

export default function Acceso({ alEntrar }) {
  const [modo, setModo] = useState("entrar");
  const [error, setError] = useState("");
  const [ocupado, setOcupado] = useState(false);

  const [correo, setCorreo] = useState("");
  const [contrasena, setContrasena] = useState("");

  const [nombreEmpresa, setNombreEmpresa] = useState("");
  const [nit, setNit] = useState("");
  const [nombreAdmin, setNombreAdmin] = useState("");

  async function iniciarSesion(correoUsado, contrasenaUsada) {
    const respuesta = await api("/api/auth/login", {
      metodo: "POST",
      cuerpo: { correo: correoUsado, contrasena: contrasenaUsada },
    });
    alEntrar(guardarSesion(respuesta));
  }

  async function enviar(evento) {
    evento.preventDefault();
    setError("");
    setOcupado(true);
    try {
      if (modo === "registrar") {
        await api("/api/empresas/registro", {
          metodo: "POST",
          cuerpo: {
            nombreEmpresa,
            nit,
            administrador: { nombre: nombreAdmin, correo, contrasena },
          },
        });
      }
      await iniciarSesion(correo, contrasena);
    } catch (e) {
      setError(e.message);
    } finally {
      setOcupado(false);
    }
  }

  return (
    <div className="acceso">
      <form className="tarjeta" onSubmit={enviar}>
        <h1>JAK Inventory</h1>
        <div className="pestanas">
          <button
            type="button"
            className={modo === "entrar" ? "activa" : ""}
            onClick={() => setModo("entrar")}
          >
            Entrar
          </button>
          <button
            type="button"
            className={modo === "registrar" ? "activa" : ""}
            onClick={() => setModo("registrar")}
          >
            Registrar empresa
          </button>
        </div>

        {modo === "registrar" && (
          <>
            <Campo etiqueta="Nombre de la empresa" valor={nombreEmpresa} alCambiar={setNombreEmpresa} required />
            <Campo etiqueta="NIT" valor={nit} alCambiar={setNit} required />
            <Campo etiqueta="Nombre del administrador" valor={nombreAdmin} alCambiar={setNombreAdmin} required />
          </>
        )}
        <Campo etiqueta="Correo" tipo="email" valor={correo} alCambiar={setCorreo} required />
        <Campo etiqueta="Contraseña" tipo="password" valor={contrasena} alCambiar={setContrasena} required />

        <Aviso>{error}</Aviso>
        <button className="primario" disabled={ocupado}>
          {ocupado ? "Un momento..." : modo === "entrar" ? "Entrar" : "Registrar y entrar"}
        </button>
      </form>
    </div>
  );
}
