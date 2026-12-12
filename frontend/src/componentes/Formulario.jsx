// Dibuja un formulario a partir de una lista de campos:
// { clave, etiqueta, tipo, requerido, opciones: [{ valor, texto }], min, paso }
export default function Formulario({
  campos,
  valores,
  alCambiar,
  alEnviar,
  ocupado = false,
  textoBoton = "Guardar",
  alCancelar,
}) {
  return (
    <form
      className="formulario"
      onSubmit={(e) => {
        e.preventDefault();
        alEnviar();
      }}
    >
      <div className="rejilla-campos">
        {campos.map((c) => {
          const valor = valores[c.clave] ?? "";
          if (c.tipo === "casilla") {
            return (
              <label key={c.clave} className="casilla">
                <input
                  type="checkbox"
                  checked={Boolean(valores[c.clave])}
                  onChange={(e) => alCambiar(c.clave, e.target.checked)}
                />
                <span>{c.etiqueta}</span>
              </label>
            );
          }
          return (
            <label key={c.clave} className="campo">
              <span>
                {c.etiqueta}
                {c.requerido ? " *" : ""}
              </span>
              {c.opciones ? (
                <select
                  value={valor}
                  required={c.requerido}
                  onChange={(e) => alCambiar(c.clave, e.target.value)}
                >
                  {(!c.requerido || valor === "") && <option value="">Elegir...</option>}
                  {c.opciones.map((o) => (
                    <option key={o.valor} value={o.valor}>
                      {o.texto}
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  type={c.tipo || "text"}
                  value={valor}
                  required={c.requerido}
                  min={c.min}
                  step={c.paso}
                  onChange={(e) => alCambiar(c.clave, e.target.value)}
                />
              )}
            </label>
          );
        })}
      </div>
      <div className="botones">
        <button className="primario ancho-auto" disabled={ocupado}>
          {ocupado ? "Guardando..." : textoBoton}
        </button>
        {alCancelar && (
          <button type="button" className="neutro" onClick={alCancelar}>
            Cancelar
          </button>
        )}
      </div>
    </form>
  );
}
