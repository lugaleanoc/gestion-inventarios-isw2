export default function Pestanas({ opciones, actual, alCambiar }) {
  return (
    <div className="pestanas barra">
      {opciones.map((o) => (
        <button
          key={o.id}
          type="button"
          className={o.id === actual ? "activa" : ""}
          onClick={() => alCambiar(o.id)}
        >
          {o.titulo}
        </button>
      ))}
    </div>
  );
}
