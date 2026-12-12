# Análisis de rendimiento — Kevvin Hernandez

Servicios: API Gateway, Proveedores y Reportes. Cinco endpoints, tres escenarios, 15 pruebas (P01 a P15), medidas **antes** y **después** de las optimizaciones.

## 1. Cómo se midió

- Herramienta: Locust, a través del Gateway (modo `gateway`), en Docker, en el mismo equipo para el antes y el después.
- Escenarios: Normal (20 usuarios), Pico (100) y Estrés (300), 60 s cada uno, con 0,5 a 1,5 s de espera entre peticiones.
- Criterio de éxito (RNF06): p95 menor a 2.000 ms y menos de 1 % de errores.
- Antes: carpeta `resultados/`. Después: carpeta `resultados-despues/`.
- Antes de las pruebas "después" se reconstruyeron las imágenes y se borró el volumen de MySQL (`docker compose down -v`), de modo que la base empezó vacía.

## 2. Qué se cambió

Los tres cambios se aplicaron juntos, solo en Proveedores y en el script de prueba:

1. **Proveedores reutiliza las conexiones a MySQL.** Antes abría una conexión nueva en cada petición; ahora cada hilo conserva la suya.
2. **Proveedores arranca gunicorn con `--threads 4`** (además de los 2 procesos), para que una petición que espera a la base no bloquee a las demás.
3. **Datos de prueba de E2.** El script creaba un proveedor por cada usuario simulado y lo asociaba al producto 1, así que ese producto llegaba a tener cientos de proveedores y cada consulta devolvía cientos de filas. Ahora usa un grupo fijo de 10.

El Gateway y Reportes **no se modificaron**. Sus endpoints (E1, E4 y E5) sirven como grupo de control.

## 3. Resultados

| Prueba | Endpoint | Escenario | p95 antes (ms) | p95 después (ms) | Cambio p95 | Peticiones/s antes | Peticiones/s después | Errores antes | Errores después | Cumple antes | Cumple después |
|---|---|---|---|---|---|---|---|---|---|---|---|
| P01 | E1 login | Normal | 100 | 100 | 0 % | 18,3 | 18,4 | 0 % | 0 % | Sí | Sí |
| P02 | E1 login | Pico | 480 | 260 | −46 % | 82,1 | 86,9 | 0 % | 0 % | Sí | Sí |
| P03 | E1 login | Estrés | 3.100 | 2.800 | −10 % | 57,8 | 89,5 | 0,46 % | 0 % | No | No |
| P04 | E2 proveedores por producto | Normal | 64 | 36 | −44 % | 18,4 | 19,1 | 0 % | 0 % | Sí | Sí |
| P05 | E2 proveedores por producto | Pico | 730 | 48 | −93 % | 79,0 | 94,2 | 0 % | 0 % | Sí | Sí |
| P06 | E2 proveedores por producto | Estrés | 4.500 | 960 | −79 % | 57,7 | 175,9 | 0,14 % | 0 % | No | Sí |
| P07 | E3 crear proveedor | Normal | 82 | 62 | −24 % | 18,4 | 18,6 | 0 % | 0 % | Sí | Sí |
| P08 | E3 crear proveedor | Pico | 870 | 92 | −89 % | 76,0 | 91,0 | 0 % | 0 % | Sí | Sí |
| P09 | E3 crear proveedor | Estrés | 3.000 | 1.200 | −60 % | 74,0 | 141,0 | 0,97 % | 0,14 % | No | Sí |
| P10 | E4 dashboard | Normal | 56 | 53 | −5 % | 18,6 | 18,8 | 0 % | 0 % | Sí | Sí |
| P11 | E4 dashboard | Pico | 230 | 160 | −30 % | 89,6 | 91,6 | 0 % | 0 % | Sí | Sí |
| P12 | E4 dashboard | Estrés | 2.200 | 2.000 | −9 % | 115,6 | 115,6 | 0,10 % | 0,07 % | No | No |
| P13 | E5 ventas por canal | Normal | 76 | 75 | −1 % | 18,5 | 18,7 | 0 % | 0 % | Sí | Sí |
| P14 | E5 ventas por canal | Pico | 410 | 730 | +78 % | 83,4 | 74,4 | 0 % | 0,02 % | Sí | Sí |
| P15 | E5 ventas por canal | Estrés | 1.700 | 3.000 | +76 % | 80,5 | 75,3 | 0,62 % | 0,55 % | Sí | No |

Totales: 52.967 peticiones antes y 67.117 después. Errores: unos 101 antes (≈ 0,19 %) y unos 43 después (≈ 0,06 %); ninguna prueba superó el 1 % en ninguna de las dos mediciones. Pruebas que cumplen el RNF06: **11 de 15 antes y 12 de 15 después**.

## 4. Análisis crítico

**E3 (crear proveedor) es la mejora que mejor se puede atribuir a los cambios.** Los datos de esta prueba no cambiaron (el script crea proveedores nuevos en ambas mediciones), así que la diferencia viene de reutilizar conexiones y agregar hilos. En estrés el p95 baja de 3.000 a 1.200 ms, el throughput sube de 74 a 141 peticiones por segundo y los errores bajan de 0,97 % a 0,14 %. P09 pasa de no cumplir a cumplir.

**E2 (proveedores por producto) mejora mucho, pero la mejora mezcla dos causas.** En estrés el p95 baja de 4.500 a 960 ms y el throughput se triplica (de 57,7 a 175,9 peticiones por segundo). Una parte viene de las optimizaciones del servicio y otra, de corregir los datos de prueba: pasamos de cientos de filas por respuesta a 10. Con estas mediciones no podemos separar cuánto aporta cada cosa, porque los tres cambios se aplicaron a la vez. Por eso la mejora de E2 es una corrección de la prueba tanto como del sistema, y la evidencia más limpia de la optimización del servicio es E3.

**E1, E4 y E5 no se tocaron y aun así cambiaron.** Es el hallazgo que más hay que tener presente al leer la tabla:

- E1 (login) mejora sin ningún cambio de código: en estrés el throughput sube de 57,8 a 89,5 peticiones por segundo y los errores pasan de 0,46 % a 0 %. Sigue sin cumplir (p95 de 2.800 ms).
- E4 (dashboard) casi no cambia, y en estrés queda con un p95 de 2.000 ms, justo en el límite: el criterio exige menos de 2.000 ms, por lo que no cumple, aunque Locust redondea los percentiles altos y la diferencia está dentro de ese redondeo.
- E5 (ventas por canal) **empeora**: P15 pasa de 1.700 a 3.000 ms y deja de cumplir, y P14 pasa de 410 a 730 ms. Ningún cambio de este trabajo toca el código ni los datos de Reportes, de Ventas o del Gateway, así que no tenemos una explicación comprobada. Hipótesis a verificar: variación entre corridas por el estado del equipo y de los contenedores en el momento de cada medición, y el estado de las bases de Ventas y Balance tras reconstruirlas.

La consecuencia práctica es que cada prueba se ejecutó **una sola vez**, y que las diferencias entre corridas de un mismo código pueden ser grandes en estrés (en E5, de hasta +76 % en el p95). Por eso solo debemos tomar como mejoras reales las que son mucho mayores que esa variación, como las de E2 y E3 en pico y estrés.

**La hipótesis de la Entrega 3 sobre el Gateway no se sostiene.** Allí propusimos que el límite estaba también en el Gateway, porque E1 y E2 se estancaban en unas 58 peticiones por segundo. En la medición "después", E2 atraviesa el mismo Gateway a 176 peticiones por segundo, más del triple. Entonces el Gateway no tiene ese tope: el estancamiento de E2 estaba en Proveedores. En E1 el límite probablemente sea el costo de verificar el hash de la contraseña (unas 90 peticiones por segundo), que es trabajo de CPU que no se resuelve con más hilos.

## 5. Conclusiones y siguientes pasos

- Las optimizaciones de Proveedores funcionan: E3 cumple ahora en estrés y E2 deja de ser el endpoint más lento del sistema.
- Quedan tres pruebas que no cumplen, todas de estrés: P03 (login), P12 (dashboard) y P15 (ventas por canal). En ninguna se llega a un 1 % de errores.
- En Kubernetes, el siguiente paso es el escalado: replicar el Gateway y Reportes (HPA de 2 a 6 réplicas sobre el Gateway) para repartir la carga de E1, E4 y E5, que son los que siguen limitados por CPU.
- Para confirmar el comportamiento de E5 habría que repetir P13 a P15 al menos tres veces y comparar la variación entre corridas.

## 6. Qué se había propuesto en la Entrega 3 y en qué estado queda

La Entrega 3 propuso tres optimizaciones y una hipótesis para validar en la Entrega 4. "Validar" significa medir si funcionan, no garantizar que todo mejore, y los resultados incluyen tanto mejoras como una hipótesis que no se sostuvo.

| Propuesta | Estado | Resultado |
|---|---|---|
| Datos de prueba de E2 con un grupo fijo de proveedores | Hecho | E2 deja de devolver cientos de filas por respuesta. |
| Limitar o paginar la respuesta de por-producto | No se hizo | Con el grupo fijo de 10 proveedores ya no hace falta para la prueba; queda como mejora si el producto llegara a tener muchos proveedores. |
| Reutilizar conexiones a MySQL y agregar `--threads` en Proveedores | Hecho | E3 cumple en estrés (p95 de 3.000 a 1.200 ms). |
| Repetir el estrés con más workers en el Gateway y medir con y sin Gateway | No se hizo | No hubo tiempo; la medición de E2 a 176 peticiones por segundo por el Gateway ya descarta que este fuera el tope de 58. |
| Hipótesis: el límite está en el Gateway | Refutada para E2 | Ver sección 4. |

## 7. Escalado automático en Kubernetes (HPA)

### Qué se probó

El Gateway tiene un HorizontalPodAutoscaler (`gateway-hpa`) con 2 réplicas mínimas, 6 máximas y objetivo de 70 % de CPU. El clúster fue Kubernetes de Docker Desktop (un solo nodo) con metrics-server. Se lanzó la prueba P03 (300 usuarios, 4 minutos) contra `http://localhost:30080` y se registró `kubectl get hpa -w` en `evidencia-hpa.txt` (captura en `evidencia-hpa.png`).

### Qué pasó

| Minuto | CPU del Gateway (objetivo 70 %) | Réplicas |
|---|---|---|
| 3 | 2 % | 2 |
| 4 | 65 % | 2 |
| 5 | 293 % | 2 |
| 6 | 453 % | 4 |
| 7 | 414 % | 6 |
| 8 | 458 % | 6 |
| 9 | 4 % (terminó la carga) | 6 |
| 14 | 3 % | 2 |

El HPA subió de 2 a 4 réplicas aproximadamente un minuto después de que el CPU superara el objetivo, llegó al máximo de 6 y bajó a 2 unos cinco minutos después de terminar la carga.

### Limitaciones

- **No hay métricas de latencia ni de errores de esta corrida.** Locust registró 0 requests: los 300 usuarios se quedaron bloqueados en el login (`requests.post` con timeout de 30 s). Lo que saturó al Gateway fue una avalancha de logins, no el tráfico normal. La carpeta `resultados-k8s` se descartó.
- **El resultado no es comparable con las pruebas de Docker Compose.** Locust, MySQL, Docker y Kubernetes compartían un PC de 7,7 GB de RAM.
- **Con 6 réplicas el CPU siguió en torno a 414-458 % del request.** Con un request de 100 m y un límite de 500 m, cada pod estaba cerca de su tope. No podemos afirmar si las réplicas extra mejoraron la latencia, porque no se midió.
- **Dos pods del Gateway se reiniciaron una vez durante la carga** (código 137). La sonda `liveness` usaba el tiempo de espera por defecto (1 s) y Kubernetes mató al contenedor al no responder `/health` a tiempo. Se corrigió en el manifiesto (`timeoutSeconds: 5`, `failureThreshold: 5`), pero la prueba no se repitió después del cambio.

### Conclusión

El mecanismo de escalado automático funciona: el Gateway sube y baja réplicas según el CPU. Esta prueba no demuestra que Kubernetes mejore el rendimiento. Para eso haría falta repetirla evitando la avalancha de logins (por ejemplo, reutilizando un token) y en un equipo con más recursos.
