import { moneda } from "../../formato.js";
import { nombreClave } from "../../etiquetas.js";
import Tabla from "../../componentes/Tabla.jsx";

const numero = new Intl.NumberFormat("es-CO");

function esObjeto(v) {
  return v !== null && typeof v === "object" && !Array.isArray(v);
}

export default function Valor({ v, dinero = false }) {
  if (v === null || v === undefined) return <span>—</span>;
  if (typeof v === "number") return <strong>{dinero ? moneda(v) : numero.format(v)}</strong>;
  if (typeof v === "boolean") return <span>{v ? "Sí" : "No"}</span>;
  if (typeof v === "string") return <span>{v}</span>;
  if (Array.isArray(v)) {
    if (v.length === 0) return <span className="suave">Sin datos</span>;
    if (v.every(esObjeto)) {
      const claves = [...new Set(v.flatMap((o) => Object.keys(o)))];
      return (
        <Tabla
          columnas={claves.map((c) => ({
            titulo: nombreClave(c),
            ver: (f) => (typeof f[c] === "object" && f[c] !== null ? JSON.stringify(f[c]) : (f[c] ?? "—")),
          }))}
          filas={v}
        />
      );
    }
    return <span>{v.join(", ")}</span>;
  }
  const entradas = Object.entries(v).filter(([, x]) => x !== null && x !== undefined);
  if (entradas.length === 0) return <span className="suave">Sin datos</span>;
  return (
    <table className="tabla pares">
      <tbody>
        {entradas.map(([k, x]) => (
          <tr key={k}>
            <th>{nombreClave(k)}</th>
            <td>
              <Valor v={x} dinero={typeof dinero === "function" ? dinero(k) : dinero} />
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
