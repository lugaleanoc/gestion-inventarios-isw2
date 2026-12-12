"""Mide E1, E2 y E4 entrando por el API Gateway (Entrega 4).

    python ejecutar_gateway.py              # las 9 (~12 minutos)
    python ejecutar_gateway.py --solo G1
    python ejecutar_gateway.py --escenario normal

Antes de medir consigue un token: intenta entrar con el usuario de pruebas
y, si no existe, registra la empresa. Deja el token en token_gateway.json.

Los resultados van a resultados-gateway/ y la tabla la arma
    python resumen_gateway.py

Requisitos: los servicios arriba, con el Gateway publicando el 8080, y los
datos ya sembrados con  python datos_de_prueba.py .

    docker compose -f docker-compose.yml -f docker-compose.pruebas.yml up -d
"""

import argparse
import json
import os
import subprocess
import sys
import time

import requests

CARPETA = os.path.dirname(os.path.abspath(__file__))
RESULTADOS = os.path.join(CARPETA, "resultados-gateway")
GATEWAY = os.getenv("URL_GATEWAY", "http://localhost:8080")

# Mismos escenarios que las pruebas directas: si no, la comparacion no
# seria entre iguales.
ESCENARIOS = {
    "normal": {"usuarios": 20, "arranque": 5, "duracion": "1m"},
    "pico": {"usuarios": 100, "arranque": 25, "duracion": "1m"},
    "estres": {"usuarios": 300, "arranque": 50, "duracion": "1m"},
}

ENDPOINTS = {
    "G1": {"clase": "G1_StockDeProducto", "titulo": "Consulta de stock por el Gateway"},
    "G2": {"clase": "G2_BusquedaDeProductos", "titulo": "Busqueda de productos por el Gateway"},
    "G4": {"clase": "G4_ResumenDeReposicion", "titulo": "Resumen de reposicion por el Gateway"},
}

# Usuario de pruebas. La empresa tiene que ser la misma de los datos
# sembrados (X-Empresa-Id: 1 en datos_de_prueba.py), si no las consultas
# no encuentran nada.
EMPRESA_ESPERADA = 1
USUARIO = {"correo": "pruebas.rendimiento@jak.test", "contrasena": "Pruebas2026"}
REGISTRO = {
    "nombreEmpresa": "JAK Pruebas de rendimiento",
    "nit": "900000001-1",
    "administrador": {
        "nombre": "Admin de pruebas",
        "correo": USUARIO["correo"],
        "contrasena": USUARIO["contrasena"],
    },
}


def conseguir_token():
    """Entra con el usuario de pruebas; si no existe, registra la empresa."""
    try:
        r = requests.post(GATEWAY + "/api/auth/login", json=USUARIO, timeout=15)
    except requests.RequestException as exc:
        print("\nNo se pudo conectar al Gateway en {}".format(GATEWAY))
        print("Revisa que este arriba:  docker compose ps gateway")
        print("Detalle: {}".format(exc))
        sys.exit(1)

    if r.status_code == 401:
        print("El usuario de pruebas no existe. Registrando la empresa ...")
        reg = requests.post(GATEWAY + "/api/empresas/registro", json=REGISTRO, timeout=30)
        if reg.status_code not in (200, 201):
            print("\nNo se pudo registrar la empresa ({}):".format(reg.status_code))
            print(reg.text[:400])
            print("\nSi dice que el correo ya existe, la contrasena del usuario")
            print("de pruebas cambio: borra ese usuario de gateway_db o cambia")
            print("el correo en este archivo.")
            sys.exit(1)
        empresa_id = reg.json().get("empresaId")
        print("  empresa {} creada".format(empresa_id))
        r = requests.post(GATEWAY + "/api/auth/login", json=USUARIO, timeout=15)

    if r.status_code != 200:
        print("\nNo se pudo entrar ({}): {}".format(r.status_code, r.text[:300]))
        sys.exit(1)

    cuerpo = r.json()
    empresa_id = cuerpo.get("usuario", {}).get("empresaId")
    if empresa_id is not None and int(empresa_id) != EMPRESA_ESPERADA:
        print("\nAVISO IMPORTANTE")
        print("  El token es de la empresa {}, pero los datos sembrados son".format(empresa_id))
        print("  de la empresa {}. Las consultas van a devolver listas vacias".format(EMPRESA_ESPERADA))
        print("  y los tiempos no servirian para comparar.")
        print("\n  Arregla una de las dos cosas:")
        print("   - Siembra los datos con X-Empresa-Id: {} en datos_de_prueba.py, o".format(empresa_id))
        print("   - Empieza de cero:  docker compose down -v  y vuelve a levantar.")
        sys.exit(1)

    with open(os.path.join(CARPETA, "token_gateway.json"), "w", encoding="utf-8") as archivo:
        json.dump({"token": cuerpo["token"], "empresaId": empresa_id}, archivo)
    print("  token listo (empresa {})".format(empresa_id))
    return cuerpo["token"]


def comprobar_que_responde(token):
    """Una peticion de prueba antes de medir, para no perder 12 minutos."""
    producto = json.load(open(os.path.join(CARPETA, "datos_sembrados.json"),
                              encoding="utf-8"))["productos"][0]
    r = requests.get(
        "{}/api/inventario/stock/productos/{}".format(GATEWAY, producto),
        headers={"Authorization": "Bearer " + token}, timeout=15)
    if r.status_code != 200:
        print("\nLa peticion de prueba fallo ({}): {}".format(r.status_code, r.text[:300]))
        if r.status_code == 403:
            print("\n403 aqui suele significar que el rol del usuario no puede leer")
            print("inventario, o que la ruta esta en la lista de rutas internas.")
        sys.exit(1)
    print("  el Gateway responde correctamente")


def correr_una(prueba, pausa):
    print("\n" + "=" * 70)
    print("{}  {}".format(prueba["id"], prueba["titulo"]))
    print("  {} usuarios, rampa {}/s, durante {}".format(
        prueba["usuarios"], prueba["arranque"], prueba["duracion"]))
    print("=" * 70)
    comando = [
        sys.executable, "-m", "locust",
        "-f", os.path.join(CARPETA, "locustfile_gateway.py"),
        prueba["clase"],
        "--headless",
        "-u", str(prueba["usuarios"]),
        "-r", str(prueba["arranque"]),
        "-t", prueba["duracion"],
        "--csv", os.path.join(RESULTADOS, prueba["id"]),
        "--csv-full-history",
        "--only-summary",
    ]
    inicio = time.time()
    resultado = subprocess.run(comando, cwd=CARPETA)
    print("  terminada en {:.0f} s (codigo {})".format(time.time() - inicio, resultado.returncode))
    if pausa:
        print("  pausa de {} s ...".format(pausa))
        time.sleep(pausa)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--solo", help="un endpoint: G1, G2 o G4")
    parser.add_argument("--escenario", choices=list(ESCENARIOS))
    parser.add_argument("--pausa", type=int, default=20)
    args = parser.parse_args()

    if not os.path.exists(os.path.join(CARPETA, "datos_sembrados.json")):
        print("\nFALTA sembrar los datos. Corre primero:")
        print("    python datos_de_prueba.py\n")
        return 1

    os.makedirs(RESULTADOS, exist_ok=True)

    print("Preparando el acceso por el Gateway ({}) ...".format(GATEWAY))
    token = conseguir_token()
    comprobar_que_responde(token)

    pruebas = []
    for clave in sorted(ENDPOINTS):
        for escenario in ("normal", "pico", "estres"):
            pruebas.append({
                "id": "{}-{}".format(clave, escenario),
                "endpoint": clave,
                "escenario": escenario,
                **ENDPOINTS[clave],
                **ESCENARIOS[escenario],
            })
    if args.solo:
        pruebas = [p for p in pruebas if p["endpoint"] == args.solo.upper()]
    if args.escenario:
        pruebas = [p for p in pruebas if p["escenario"] == args.escenario]
    if not pruebas:
        print("Ninguna prueba coincide con lo que pediste.")
        return 1

    print("\nSe van a ejecutar {} pruebas (~{} minutos de medicion + pausas).".format(
        len(pruebas), sum(int(p["duracion"].rstrip("m")) for p in pruebas)))

    for prueba in pruebas:
        correr_una(prueba, args.pausa if prueba is not pruebas[-1] else 0)

    print("\nTodas terminadas. Los resultados estan en resultados-gateway/")
    print("Ahora:  python resumen_gateway.py")
    return 0


if __name__ == "__main__":
    sys.exit(main())
