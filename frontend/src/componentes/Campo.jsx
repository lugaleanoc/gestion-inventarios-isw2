export default function Campo({ etiqueta, valor, alCambiar, tipo = "text", ...resto }) {
  return (
    <label className="campo">
      <span>{etiqueta}</span>
      <input
        type={tipo}
        value={valor}
        onChange={(e) => alCambiar(e.target.value)}
        {...resto}
      />
    </label>
  );
}
