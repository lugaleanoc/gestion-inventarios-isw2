# Análisis de pruebas: antes y después

Servicios: Configuración, Ventas y Balance Diario.

Para que una prueba cumpla (RNF06), el p95 tiene que ser menor a 2000 ms y
los errores menores al 1 %. Las 15 pruebas están explicadas en
[PLAN_PRUEBAS.md](PLAN_PRUEBAS.md).

## Qué cambiamos

En la Entrega 3 vimos que registrar una venta (E3) era lo más lento. Cada
venta se guarda en la base de Ventas y luego espera a que Balance responda.
Gunicorn tenía 2 procesos con un solo hilo cada uno, entonces solo se
atendían 2 peticiones al tiempo y las demás tenían que esperar.

Lo que hicimos fue agregar hilos a gunicorn en Ventas y en Balance:

```
antes:    gunicorn -w 2 -b 0.0.0.0:8000 ...
después:  gunicorn -w 2 --threads 4 -b 0.0.0.0:8000 ...
```

Así cada proceso tiene 4 hilos y, mientras uno espera, los otros siguen
trabajando. Pasamos de atender 2 peticiones al tiempo a atender 8.

A Configuración no le cambiamos nada.

## Cómo medimos

Las pruebas del "después" se hicieron igual que las del "antes": en Docker,
en el mismo computador, con los mismos escenarios (20, 100 y 300 usuarios) y
1 minuto por prueba. Los resultados están en `resultados/` (antes) y
`resultados-despues/` (después).

## Resultados

| Prueba | Endpoint | Escenario | p95 antes (ms) | p95 después (ms) | Req/s antes | Req/s después | ¿Cumple antes? | ¿Cumple después? |
|---|---|---|---|---|---|---|---|---|
| P01 | E1 | normal | 9 | 10 | 19.6 | 19.5 | Sí | Sí |
| P02 | E1 | pico | 10 | 11 | 97.8 | 98.0 | Sí | Sí |
| P03 | E1 | estrés | 19 | 21 | 286.0 | 286.4 | Sí | Sí |
| P04 | E2 | normal | 18 | 35 | 19.4 | 19.3 | Sí | Sí |
| P05 | E2 | pico | 32 | 31 | 97.1 | 96.2 | Sí | Sí |
| P06 | E2 | estrés | 730 | 670 | 182.9 | 182.7 | Sí | Sí |
| P07 | E3 | normal | 89 | 82 | 18.7 | 18.6 | Sí | Sí |
| P08 | E3 | pico | 1500 | 230 | 41.6 | 87.1 | Sí | Sí |
| P09 | E3 | estrés | 16000 | 4700 | 25.7 | 84.7 | No | No |
| P10 | E4 | normal | 34 | 32 | 18.1 | 19.0 | Sí | Sí |
| P11 | E4 | pico | 180 | 35 | 92.8 | 95.6 | Sí | Sí |
| P12 | E4 | estrés | 1300 | 130 | 144.9 | 279.2 | Sí | Sí |
| P13 | E5 | normal | 110 | 79 | 18.4 | 18.2 | Sí | Sí |
| P14 | E5 | pico | 840 | 150 | 64.7 | 92.7 | Sí | Sí |
| P15 | E5 | estrés | 3900 | 1600 | 64.5 | 131.3 | No | Sí |

**Antes cumplían 13 de 15 (fallaban P09 y P15). Ahora cumplen 14 de 15
(solo falla P09).** En las dos mediciones hubo 0 % de errores.

## Qué observamos

- **Configuración (P01 a P06) quedó casi igual.** Era lo esperado, porque no
  la tocamos. Eso también nos dice que las mejoras de las otras pruebas
  vienen del cambio y no de que el computador estuviera más rápido ese día.

- **Registrar venta (E3) mejoró bastante.** En pico el p95 bajó de 1500 a
  230 ms y se atendieron el doble de ventas por segundo. En estrés bajó de
  16 s a 4,7 s.

- **P09 sigue sin cumplir.** Con 300 usuarios, 8 peticiones al tiempo todavía
  no alcanzan, porque cada venta tiene que escribir en MySQL y esperar a
  Balance. Para que cumpla habría que poner más réplicas de Ventas (en
  Kubernetes se puede con `kubectl scale`) o hacer que la venta no espere la
  respuesta de Balance. Lo segundo cambia cómo se comunican los servicios,
  así que no lo hicimos en esta entrega.

- **El resumen de ventas (E4) también mejoró**, aunque no era el objetivo.
  En estrés el p95 bajó de 1300 a 130 ms. Como E4 también está en Ventas,
  le sirvieron los hilos.

- **El balance diario (E5) ahora cumple en estrés** (de 3,9 s a 1,6 s). Y eso
  que esta vez había más del doble de ventas guardadas (unas 11 250 contra
  unas 5 080), porque E3 alcanzó a registrar más.

## Conclusión

Con un cambio pequeño, agregar hilos a gunicorn, se arregló el problema
principal que encontramos en la Entrega 3. P15 ya cumple y P09 mejoró mucho,
aunque todavía no llega. Para P09 la solución sería escalar Ventas con más
réplicas, que es justo lo que permite Kubernetes en esta entrega.

## Cómo repetir las pruebas

```bash
docker compose -f docker-compose.yml -f docker-compose.pruebas.yml up -d --build mysql configuracion ventas balance
cd perf-tests/jasmin
pip install -r requirements.txt
python datos_prueba.py
python ejecutar_pruebas.py
```
