"""Las mismas pruebas de lectura, pero entrando por el API Gateway (RNF09).

Mide cuanto tiempo agrega el Gateway frente a pegarle directo al servicio.
Era uno de los pendientes de la Entrega 3.

Solo estan E1, E2 y E4. E3 y E5 NO se pueden medir por aqui: son rutas
internas y el Gateway las responde con 403 SIN_PERMISO a cualquier cliente
externo (services/gateway/app/config.py). Medirlas por fuera mediria la
velocidad del rechazo, no la del servicio.

No se corre a mano: lo lanza  python ejecutar_gateway.py , que antes
consigue el token y lo deja en token_gateway.json.
"""

import json
import os
import random
import sys

from locust import HttpUser, between, task

CARPETA = os.path.dirname(os.path.abspath(__file__))

# --- Datos sembrados (los mismos que usan las pruebas directas) ----------
try:
    with open(os.path.join(CARPETA, "datos_sembrados.json"), encoding="utf-8") as archivo:
        DATOS = json.load(archivo)
    PRODUCTOS = DATOS["productos"]
except (OSError, KeyError, ValueError):
    sys.exit("Falta datos_sembrados.json. Corre primero:  python datos_de_prueba.py")

# --- Token -----------------------------------------------------------------
# Lo consigue ejecutar_gateway.py una sola vez. Si cada usuario virtual
# hiciera login, con 300 usuarios se estaria midiendo el login y no la
# lectura.
try:
    with open(os.path.join(CARPETA, "token_gateway.json"), encoding="utf-8") as archivo:
        TOKEN = json.load(archivo)["token"]
except (OSError, KeyError, ValueError):
    sys.exit("Falta token_gateway.json. Corre:  python ejecutar_gateway.py")

# El Gateway pone el a quien y el con que rol a partir del token, y borra
# cualquier X-Empresa-Id o X-Rol que mande el cliente. Por eso aqui solo va
# el token: es justamente lo que se quiere medir.
AUTORIZACION = {"Authorization": "Bearer " + TOKEN}

BUSQUEDAS = ["cuaderno", "argollado", "rayado", "escolar", "oficina", "eco"]

GATEWAY = os.getenv("URL_GATEWAY", "http://localhost:8080")


class _Base(HttpUser):
    abstract = True
    host = GATEWAY
    # La misma pausa que en las pruebas directas: si no, la comparacion
    # no seria entre iguales.
    wait_time = between(0.5, 1.5)


class G1_StockDeProducto(_Base):
    """E1 por el Gateway: consulta puntual de stock."""

    @task
    def consultar_stock(self):
        producto_id = random.choice(PRODUCTOS)
        self.client.get(
            "/api/inventario/stock/productos/{}".format(producto_id),
            headers=AUTORIZACION,
            name="G1 GET /stock/productos/{id}",
        )


class G2_BusquedaDeProductos(_Base):
    """E2 por el Gateway: busqueda por texto."""

    @task
    def buscar(self):
        self.client.get(
            "/api/inventario/productos",
            params={"q": random.choice(BUSQUEDAS), "porPagina": 20},
            headers=AUTORIZACION,
            name="G2 GET /productos?q=",
        )


class G4_ResumenDeReposicion(_Base):
    """E4 por el Gateway: resumen de solicitudes y ordenes."""

    @task
    def resumen(self):
        self.client.get(
            "/api/reposicion/resumen",
            headers=AUTORIZACION,
            name="G4 GET /reposicion/resumen",
        )
