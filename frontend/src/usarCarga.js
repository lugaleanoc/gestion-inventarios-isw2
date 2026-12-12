import { useCallback, useEffect, useState } from "react";
import { api } from "./api.js";

// Pide datos al sistema cuando la pantalla se abre y devuelve también "recargar"
// para volver a pedirlos después de guardar un cambio.
export function usarCarga(ruta, consulta) {
  const [datos, setDatos] = useState(null);
  const [error, setError] = useState("");
  const [cargando, setCargando] = useState(true);
  const clave = JSON.stringify(consulta || {});

  const recargar = useCallback(async () => {
    if (!ruta) {
      setDatos(null);
      setCargando(false);
      return;
    }
    setCargando(true);
    setError("");
    try {
      setDatos(await api(ruta, { consulta: JSON.parse(clave) }));
    } catch (e) {
      setError(e.message);
    } finally {
      setCargando(false);
    }
  }, [ruta, clave]);

  useEffect(() => {
    recargar();
  }, [recargar]);

  return { datos, error, cargando, recargar };
}
