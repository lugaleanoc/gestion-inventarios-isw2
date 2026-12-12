"""Compara las pruebas por el Gateway contra las pruebas directas.

    python resumen_gateway.py

Lee resultados-gateway/ (por el Gateway) y resultados/ (directo al
servicio) y escribe resultados-gateway/comparacion.md con el sobrecosto
que agrega el Gateway en cada prueba.

Solo compara E1, E2 y E4: E3 y E5 son rutas internas y el Gateway no las
deja pasar.
"""

import csv
import os
import sys

CARPETA = os.path.dirname(os.path.abspath(__file__))
DIRECTO = os.path.join(CARPETA, "resultados")
POR_GATEWAY = os.path.join(CARPETA, "resultados-gateway")

# G1 por el Gateway se compara contra E1 directo, y asi las tres.
PAREJAS = {"G1": "E1", "G2": "E2", "G4": "E4"}
NOMBRES = {
    "G1": "Consulta de stock de un producto",
    "G2": "Busqueda de productos por texto",
    "G4": "Resumen de reposicion",
}
ESCENARIOS = {"normal": "Carga normal (20 usuarios)",
              "pico": "Carga pico (100 usuarios)",
              "estres": "Estres (300 usuarios)"}


def numero(fila, *nombres):
    """Lee una columna probando varios nombres: Locust los ha cambiado."""
    for nombre in nombres:
        if nombre in fila and fila[nombre] not in ("", "N/A"):
            try:
                return float(fila[nombre])
            except ValueError:
                pass
    return 0.0


def leer(archivo):
    """Saca del CSV la fila Aggregated, que es el total de la prueba."""
    if not os.path.exists(archivo):
        return None
    with open(archivo, newline="", encoding="utf-8") as f:
        for fila in csv.DictReader(f):
            if fila.get("Name") == "Aggregated":
                peticiones = numero(fila, "Request Count", "Requests")
                fallos = numero(fila, "Failure Count", "Failures")
                return {
                    "peticiones": int(peticiones),
                    "p50": numero(fila, "50%", "50%ile"),
                    "p95": numero(fila, "95%", "95%ile"),
                    "error": (fallos / peticiones * 100) if peticiones else 0.0,
                }
    return None


def ms(valor):
    return "{:.0f} ms".format(valor)


def main():
    if not os.path.isdir(POR_GATEWAY):
        sys.exit("No hay resultados-gateway/. Corre primero:  python ejecutar_gateway.py")

    lineas = [
        "# El Gateway en el medio: cuanto agrega",
        "",
        "Comparacion de las mismas lecturas medidas directo contra el servicio",
        "y entrando por el API Gateway. Mismos escenarios, mismos datos.",
        "",
        "E3 y E5 no aparecen porque son rutas internas: el Gateway responde",
        "403 SIN_PERMISO a cualquier cliente externo, por diseno (RNF09).",
        "",
    ]
    faltantes = []

    for escenario, titulo in ESCENARIOS.items():
        lineas += ["## {}".format(titulo), "",
                   "| Prueba | p50 directo | p50 Gateway | p95 directo | p95 Gateway | Sobrecosto p95 | Error |",
                   "| --- | ---: | ---: | ---: | ---: | ---: | ---: |"]
        for clave, pareja in PAREJAS.items():
            g = leer(os.path.join(POR_GATEWAY, "{}-{}_stats.csv".format(clave, escenario)))
            d = leer(os.path.join(DIRECTO, "{}-{}_stats.csv".format(pareja, escenario)))
            if g is None:
                faltantes.append("{}-{} (por el Gateway)".format(clave, escenario))
                continue
            if d is None:
                faltantes.append("{}-{} (directo)".format(pareja, escenario))
                continue
            sobrecosto = g["p95"] - d["p95"]
            veces = (" ({:.1f}x)".format(g["p95"] / d["p95"])) if d["p95"] else ""
            lineas.append("| {} | {} | {} | {} | {} | +{}{} | {:.2f} % |".format(
                NOMBRES[clave], ms(d["p50"]), ms(g["p50"]),
                ms(d["p95"]), ms(g["p95"]), ms(sobrecosto), veces, g["error"]))
        lineas.append("")

    if faltantes:
        lineas += ["## Pruebas que faltan", "",
                   "No se encontraron los CSV de:", ""]
        lineas += ["- {}".format(f) for f in faltantes]
        lineas.append("")

    salida = os.path.join(POR_GATEWAY, "comparacion.md")
    with open(salida, "w", encoding="utf-8") as archivo:
        archivo.write("\n".join(lineas) + "\n")

    print("\n".join(lineas))
    print("\nEscrito en {}".format(salida))
    print("Pega la tabla en la seccion 7 de analisis.md.")
    return 0


if __name__ == "__main__":
    sys.exit(main())
