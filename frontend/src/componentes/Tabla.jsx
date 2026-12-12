export default function Tabla({ columnas, filas, vacio = "No hay registros.", acciones }) {
  if (!filas || filas.length === 0) return <p className="vacio">{vacio}</p>;
  return (
    <div className="envoltura-tabla">
      <table className="tabla">
        <thead>
          <tr>
            {columnas.map((c) => (
              <th key={c.titulo}>{c.titulo}</th>
            ))}
            {acciones && <th />}
          </tr>
        </thead>
        <tbody>
          {filas.map((fila, i) => (
            <tr key={i}>
              {columnas.map((c) => (
                <td key={c.titulo}>{c.ver(fila)}</td>
              ))}
              {acciones && <td className="acciones">{acciones(fila)}</td>}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
