import { usarCarga } from "../../usarCarga.js";
import { ESTADOS_ORDEN, ESTADOS_SOLICITUD } from "../../etiquetas.js";
import Aviso from "../../componentes/Aviso.jsx";

function Grupo({ titulo, estados, cantidades }) {
  return (
    <>
      <h4>{titulo}</h4>
      <div className="rejilla">
        {estados.map((e) => (
          <div className="tarjeta indicador" key={e.valor}>
            <span className="suave">{e.texto}</span>
            <strong>{cantidades[e.valor] ?? 0}</strong>
          </div>
        ))}
      </div>
    </>
  );
}

export default function ResumenReposicion() {
  const { datos, error } = usarCarga("/api/reposicion/resumen");
  const solicitudes = datos ? datos.solicitudes ?? datos : {};
  const ordenes = datos?.ordenes ?? {};
  return (
    <div>
      <Aviso>{error}</Aviso>
      {datos && (
        <>
          <Grupo titulo="Solicitudes por estado" estados={ESTADOS_SOLICITUD} cantidades={solicitudes} />
          <Grupo titulo="Órdenes de compra por estado" estados={ESTADOS_ORDEN} cantidades={ordenes} />
        </>
      )}
    </div>
  );
}
