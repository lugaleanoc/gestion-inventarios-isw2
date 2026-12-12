export default function Paginacion({ pagina, porPagina, total, alCambiar }) {
  if (!total) return null;
  return (
    <div className="paginacion">
      <button className="neutro" disabled={pagina <= 1} onClick={() => alCambiar(pagina - 1)}>
        Anterior
      </button>
      <span>
        Página {pagina} · {total} en total
      </span>
      <button className="neutro" disabled={pagina * porPagina >= total} onClick={() => alCambiar(pagina + 1)}>
        Siguiente
      </button>
    </div>
  );
}
