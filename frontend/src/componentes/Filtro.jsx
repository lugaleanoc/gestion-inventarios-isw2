export default function Filtro({ etiqueta, valor, alCambiar, opciones, tipo = "text" }) {
  return (
    <label className="campo filtro">
      <span>{etiqueta}</span>
      {opciones ? (
        <select value={valor} onChange={(e) => alCambiar(e.target.value)}>
          <option value="">Todos</option>
          {opciones.map((o) => (
            <option key={o.valor} value={o.valor}>
              {o.texto}
            </option>
          ))}
        </select>
      ) : (
        <input type={tipo} value={valor} onChange={(e) => alCambiar(e.target.value)} />
      )}
    </label>
  );
}
