// Toda la comunicación con el sistema pasa por este archivo.
// Las rutas son relativas ("/api/..."): en desarrollo las reenvía el proxy de Vite
// al Gateway, y en producción lo hará Nginx. La interfaz nunca conoce otra dirección.

const CLAVE = "jak_sesion";
let alExpirarSesion = null;

export class ErrorApi extends Error {
  constructor(estado, codigo, detalle) {
    super(detalle);
    this.estado = estado;
    this.codigo = codigo;
  }
}

export function registrarAlExpirar(funcion) {
  alExpirarSesion = funcion;
}

function leerVencimientoDelToken(token) {
  try {
    const carga = token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
    const datos = JSON.parse(atob(carga));
    return datos.exp ? datos.exp * 1000 : null;
  } catch {
    return null;
  }
}

export function guardarSesion(respuestaLogin) {
  const { token, usuario, expiraEn } = respuestaLogin;
  const venceEn = leerVencimientoDelToken(token) ?? Date.now() + expiraEn * 1000;
  const sesion = { token, usuario, venceEn };
  try {
    localStorage.setItem(CLAVE, JSON.stringify(sesion));
  } catch {
    // sin almacenamiento disponible: la sesión dura hasta recargar la página
  }
  return sesion;
}

export function leerSesion() {
  try {
    const sesion = JSON.parse(localStorage.getItem(CLAVE));
    if (sesion && sesion.token && sesion.venceEn > Date.now()) return sesion;
  } catch {
    // dato dañado: se ignora
  }
  return null;
}

export function borrarSesion() {
  try {
    localStorage.removeItem(CLAVE);
  } catch {
    // nada que borrar
  }
}

export async function api(ruta, { metodo = "GET", cuerpo, consulta } = {}) {
  const sesion = leerSesion();

  const parametros = new URLSearchParams();
  for (const [clave, valor] of Object.entries(consulta || {})) {
    if (valor !== undefined && valor !== null && valor !== "") {
      parametros.append(clave, valor);
    }
  }
  const texto = parametros.toString();
  const url = texto ? `${ruta}?${texto}` : ruta;

  const cabeceras = {};
  if (cuerpo !== undefined) cabeceras["Content-Type"] = "application/json";
  if (sesion) cabeceras["Authorization"] = `Bearer ${sesion.token}`;

  let respuesta;
  try {
    respuesta = await fetch(url, {
      method: metodo,
      headers: cabeceras,
      body: cuerpo !== undefined ? JSON.stringify(cuerpo) : undefined,
    });
  } catch {
    throw new ErrorApi(
      0,
      "SIN_CONEXION",
      "No se pudo conectar con el sistema. Verifica que esté levantado."
    );
  }

  if (respuesta.status === 204) return null;

  let datos = null;
  try {
    datos = await respuesta.json();
  } catch {
    // respuesta sin cuerpo JSON
  }

  if (!respuesta.ok) {
    if (respuesta.status === 401 && sesion && alExpirarSesion) alExpirarSesion();
    const sinRespuesta = respuesta.status >= 500 && !datos?.detalle;
    throw new ErrorApi(
      respuesta.status,
      datos?.error || "ERROR",
      datos?.detalle ||
        (sinRespuesta
          ? `El sistema no respondió correctamente (error ${respuesta.status}). Verifica que esté levantado.`
          : `Error ${respuesta.status}`)
    );
  }
  return datos;
}
