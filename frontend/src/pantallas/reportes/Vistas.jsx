import { moneda } from "../../formato.js";
import { METRICAS_DASHBOARD, nombreClave } from "../../etiquetas.js";
import { usarLocales } from "../../datos.js";
import Panel from "./Panel.jsx";
import TablaBalance, { esBalanceCompleto } from "./TablaBalance.jsx";
import Valor from "./Valor.jsx";

function Tarjeta({ titulo, children }) {
  return (
    <div className="tarjeta panel-metrica">
      <h3>{titulo}</h3>
      {children}
    </div>
  );
}

function Indicador({ titulo, valor }) {
  return (
    <div className="tarjeta indicador">
      <span className="suave">{titulo}</span>
      <strong>{valor}</strong>
    </div>
  );
}

export function Dashboard() {
  return (
    <Panel ruta={() => "/api/reportes/dashboard"} usaLocal>
      {(d) => {
        const metricas = Object.entries(d.metricas ?? {});
        if (metricas.length === 0) {
          return (
            <p className="vacio">
              No hay métricas para mostrar. Elígelas en Configuración → Preferencias → Qué muestra el dashboard.
            </p>
          );
        }
        return (
          <div className="rejilla tres">
            {metricas.map(([clave, valor]) => {
              const info = METRICAS_DASHBOARD[clave];
              return (
                <Tarjeta key={clave} titulo={info?.titulo ?? nombreClave(clave)}>
                  {esBalanceCompleto(valor) ? (
                    <TablaBalance v={valor} />
                  ) : (
                    <Valor v={valor} dinero={info?.dinero ?? false} />
                  )}
                </Tarjeta>
              );
            })}
          </div>
        );
      }}
    </Panel>
  );
}

export function VentasPorCanal() {
  return (
    <Panel ruta={() => "/api/reportes/ventas-por-canal"} usaLocal usaPeriodo>
      {(d) => (
        <>
          <div className="rejilla">
            <Indicador titulo="Total vendido" valor={moneda(d.totalVentas)} />
          </div>
          <div className="rejilla dos">
            <Tarjeta titulo="Por canal">
              <Valor v={d.porCanal} dinero />
            </Tarjeta>
            <Tarjeta titulo="Por medio de pago">
              <Valor v={d.porMedioPago} dinero />
            </Tarjeta>
          </div>
        </>
      )}
    </Panel>
  );
}

export function InventarioReporte() {
  return (
    <Panel ruta={() => "/api/reportes/inventario"} usaLocal usaPeriodo>
      {(d) => (
        <>
          <div className="rejilla">
            <Indicador titulo="Valor del inventario" valor={moneda(d.valorTotal)} />
            <Indicador titulo="Productos" valor={d.cantidadProductos ?? "—"} />
          </div>
          <div className="rejilla dos">
            <Tarjeta titulo="Mayor rotación">
              <Valor v={d.mayorRotacion} />
            </Tarjeta>
            <Tarjeta titulo="Menor rotación">
              <Valor v={d.menorRotacion} />
            </Tarjeta>
          </div>
        </>
      )}
    </Panel>
  );
}

export function Agotados() {
  return (
    <Panel ruta={() => "/api/reportes/productos-agotados"}>
      {(d) => (
        <div className="rejilla dos">
          <Tarjeta titulo="Agotados">
            <Valor v={d.agotados} />
          </Tarjeta>
          <Tarjeta titulo="Bajo el mínimo">
            <Valor v={d.bajoMinimo} />
          </Tarjeta>
        </div>
      )}
    </Panel>
  );
}

export function Reposiciones() {
  return (
    <Panel ruta={() => "/api/reportes/reposiciones"}>
      {(d) => (
        <Tarjeta titulo="Solicitudes por estado">
          <Valor v={d.porEstado} />
        </Tarjeta>
      )}
    </Panel>
  );
}

export function BalanceReporte() {
  return (
    <Panel ruta={() => "/api/reportes/balance"} usaLocal usaPeriodo>
      {(d) => (
        <div className="rejilla tres">
          <Tarjeta titulo="Ingresos">
            <Valor v={d.ingresos} dinero />
          </Tarjeta>
          <Tarjeta titulo="Egresos">
            <Valor v={d.egresos} dinero />
          </Tarjeta>
          <Tarjeta titulo="Disponible">
            <Valor v={d.disponible} dinero />
          </Tarjeta>
        </div>
      )}
    </Panel>
  );
}

const esDinero = (clave) => /^(valor|total|ingresos|egresos|disponible)/i.test(clave);

export function PorLocal() {
  const locales = usarLocales();
  return (
    <Panel ruta={(id) => `/api/reportes/locales/${id}`} usaLocal localObligatorio usaPeriodo>
      {(d) => (
        <>
          <h3>{locales.nombre(d.localId)}</h3>
          <div className="rejilla tres">
            <Tarjeta titulo="Inventario">
              <Valor v={d.inventario} dinero={esDinero} />
            </Tarjeta>
            <Tarjeta titulo="Ventas">
              <Valor v={d.ventas} dinero={esDinero} />
            </Tarjeta>
            <Tarjeta titulo="Balance">
              <Valor v={d.balance} dinero={esDinero} />
            </Tarjeta>
          </div>
        </>
      )}
    </Panel>
  );
}
