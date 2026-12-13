# Pruebas de rendimiento — Inventario y Reposición

Amanda Galeano · 15 pruebas (5 endpoints × 3 escenarios), RNF11.

En esta carpeta hay **tres corridas**, y conviene no confundirlas:

| Carpeta | Qué es | Usuarios | Peticiones |
|---|---|---|---|
| `resultados/` | Las 15 pruebas oficiales, con los escenarios que acordó el equipo el 23/11 | 20 / 100 / 300 | 114.797 |
| `resultados-1-proceso/` | El «antes» del experimento de procesos | 10 / 50 / 150 | 162.876 |
| `resultados-2-procesos/` | El «después» del mismo experimento | 10 / 50 / 150 | 163.976 |

El experimento se corrió con cargas más bajas que las oficiales, a propósito:
lo que se compara es una configuración contra otra, y para eso las dos
corridas tienen que ser iguales entre sí, no iguales a la medición oficial.

---

## 1. Las 15 pruebas oficiales

**Las 15 cumplen el RNF06, con 0 % de errores en 114.797 peticiones.**
Escenarios de 20, 100 y 300 usuarios, los acordados por el equipo.

| Escenario | Peor p95 | Errores |
|---|---:|---:|
| Carga normal (20 usuarios) | 21 ms | 0 % |
| Carga pico (100 usuarios) | 18 ms | 0 % |
| Estrés (300 usuarios) | 490 ms | 0 % |

El peor caso de todos es E3, el descuento de stock bajo estrés, con 490 ms:
**cuatro veces por debajo** del límite de 2 segundos que exige el RNF06.

---

## 2. El experimento: uno contra dos procesos de Gunicorn

Aparte de la medición oficial se hizo un experimento para decidir con cuántos
procesos de Gunicorn dejar los servicios. Dos corridas completas de las 15
pruebas, el 23 de noviembre, con 10/50/150 usuarios, 500 productos sembrados
y la base vacía al empezar cada una. Entre las dos, **326.852 peticiones y
ninguna falló**.

| Escenario | Peor p95 (1 proceso) | Peor p95 (2 procesos) | Errores |
|---|---:|---:|---:|
| Carga normal (10 usuarios) | 23 ms | 22 ms | 0 % |
| Carga pico (50 usuarios) | 20 ms | 23 ms | 0 % |
| Estrés (150 usuarios) | 150 ms | 220 ms | 0 % |

### Los dos números del resultado, que no se contradicen

| Cifra | Qué mide |
|---|---|
| **El p95 mejoró en 12 de las 15 pruebas** | Comparación prueba por prueba. Mejoró en 12, se mantuvo en 1 y empeoró en 2. |
| **El peor p95 pasó de 150 ms a 220 ms** | Solo el peor caso de todas: E3 bajo estrés. Es una de las 2 que empeoraron. |

No hay que escoger una. En la sustentación se dicen las dos juntas: *mejoró
en 12 de 15, y empeoró justo donde más importaba, que es lo que llevó al
hallazgo principal.*

---

## 3. Por qué se cambió el número de procesos


La primera corrida mostró que las lecturas no se degradaban con la carga y
las escrituras sí. La explicación más probable era que **el contenedor
atendía una petición a la vez**: Gunicorn corría con un solo proceso
trabajador, así que las peticiones hacían fila antes de entrar.

Los números apoyaban esa idea:

| | Trabajo por petición | Peticiones/s | Ocupación del proceso |
|---|---:|---:|---:|
| E1 lectura | ~4 ms | 146,1/s | 58 % |
| E3 escritura | ~7 ms | 134,1/s | 94 % |

Una escritura cuesta casi el doble que una lectura, porque además de
consultar actualiza el saldo e inserta la fila del kardex. Y una fila de
espera no crece proporcional: se dispara cerca del 100 %.

**Había un motivo para tener un solo proceso, y había que arreglarlo
primero.** Las tablas se creaban al arrancar la aplicación, y Gunicorn
ejecuta ese código una vez por proceso: con dos, los dos intentaban crear
las mismas tablas al tiempo y MySQL respondía
`(1050, "Table 'categorias' already exists")`.

Se corrigió separando los dos trabajos: `init_db.py` crea las tablas una
sola vez, antes de arrancar Gunicorn, y la aplicación ya no las crea
(`CREAR_TABLAS=false`). Con eso el número de procesos dejó de estar atado a
la base de datos. Es la misma separación que hoy usan los manifiestos de
Kubernetes.

**Hipótesis, escrita antes de medir:** el p95 de E3 bajo estrés debería
bajar de 150 ms a entre 30 y 60 ms.

---

## 4. Resultado: mejoró en casi todo, menos donde se esperaba

De las 15 pruebas, **el p95 mejoró en 12, se mantuvo en 1 y empeoró en 2.**
Las dos que empeoraron son las dos de E3 con más carga.

| Prueba | p95 antes | p95 después | |
|---|---:|---:|---|
| E1 estrés | 12 ms | 11 ms | mejor |
| E2 estrés | 16 ms | 13 ms | mejor |
| E4 estrés | 10 ms | 10 ms | igual |
| **E5 estrés** | **37 ms** | **15 ms** | **mejor, menos de la mitad** |
| **E3 pico** | **20 ms** | **23 ms** | **peor** |
| **E3 estrés** | **150 ms** | **220 ms** | **peor** |

Pero mirar solo el p95 de E3 engaña. La distribución completa:

| E3 bajo estrés | 1 proceso | 2 procesos | |
|---|---:|---:|---|
| p50, la petición típica | 65 ms | **16 ms** | **4 veces mejor** |
| p95 | 150 ms | 220 ms | peor |
| p99 | 450 ms | 1.500 ms | peor |
| p99,9 | 3.500 ms | 3.200 ms | igual |
| Throughput | 134,1/s | 137,6/s | algo mejor |

**La petición normal pasó de 65 ms a 16 ms, pero las peores empeoraron.**

---

## 5. Hallazgo principal: el cuello de botella se movió

Es lo más valioso del ejercicio, y no es lo que se esperaba.

**Con un proceso,** las peticiones hacían fila *antes* de entrar a la
aplicación. Llegaban a la base de una en una, así que nunca se peleaban
entre ellas: el cuello estaba en la aplicación.

**Con dos procesos,** las peticiones entran de a dos y llegan a la base al
mismo tiempo. Ahí aparece algo que antes estaba tapado:
`POST /stock/descuentos` bloquea la fila del stock con `SELECT ... FOR
UPDATE` para que dos ventas simultáneas no dejen el inventario en negativo.
Cuando los dos procesos piden el mismo producto, uno espera a que el otro
suelte la fila.

**El cuello de botella pasó de la aplicación a la base de datos.** Por eso
la petición típica mejoró cuatro veces (ya no hace fila para entrar) y las
peores empeoraron (ahora sí compiten por la misma fila).

La prueba de que es el bloqueo y no otra cosa: **E3 es el único endpoint que
bloquea filas, y es el único que empeoró.** E5, que también escribe pero no
bloquea nada, mejoró a menos de la mitad (37 ms → 15 ms).

### La predicción falló, y eso también se explica

Se había predicho que el p95 de E3 bajaría a 30-60 ms. **No pasó: subió a
220 ms.** La predicción acertó en la causa que había medido —el proceso
único— pero no contaba con que al quitarla aparecería otra que estaba
escondida detrás. Es lo normal al optimizar: quitar un cuello de botella no
hace el sistema infinitamente más rápido, solo deja ver el siguiente.

### Los picos de 3,4 segundos no cambiaron, y eso dice de dónde vienen

En las dos corridas, E3 y E5 tienen peticiones sueltas de unos 3,4 segundos,
y el número **casi no se movió** al duplicar los procesos (3.527 → 3.366 ms
en E3; 3.478 → 2.329 ms en E5).

Si fueran por falta de procesos, habrían bajado. Como no bajaron, la causa
es otra, y encaja con una sola cosa: **E3 y E5 son los dos únicos endpoints
que llaman a Configuración y a Proveedores, que no estaban levantados**. El
timeout de esas llamadas es de 3 segundos, y cada 30 segundos el circuit
breaker deja pasar una petición para comprobar si el servicio revivió: esa
petición paga el timeout completo.

O sea: **esos picos desaparecen cuando los ocho servicios estén arriba**, y
no son un problema de estos dos servicios. Los tres endpoints que no llaman
a nadie (E1, E2, E4) nunca pasaron de 138 ms en ninguna corrida.

---

## 6. Decisión: se queda con dos procesos

Aunque el p95 de E3 empeoró, la configuración de dos procesos es mejor:

- El p95 mejoró en 12 de las 15 pruebas.
- La petición típica de E3 es 4 veces más rápida (65 → 16 ms).
- E5 bajo estrés mejoró a menos de la mitad (37 → 15 ms).
- El throughput subió un poco en las dos escrituras.
- Con un solo proceso el servicio **no puede atender dos peticiones a la
  vez**, que es una mala propiedad en sí misma, al margen de los números.

Lo que empeoró afecta al 5 % peor de un solo endpoint, bajo una carga por
encima de la esperada, y sigue nueve veces por debajo del límite del RNF06.

**Y la optimización que sigue ya no es poner más procesos.** Para la cola de
E3 habría que atacar el bloqueo: que la fila del stock esté retenida el
menor tiempo posible. Poner cuatro procesos probablemente empeoraría el p95
todavía más, porque habría cuatro peleando por la misma fila en vez de dos.

---

## 7. Lo que estas pruebas NO demostraron

Hay que decirlo, porque un resultado donde todo pasa suele significar que no
se apretó lo suficiente.

**No se encontró el límite del sistema.** El throughput medido fue el que la
propia prueba permitía, no el que el servicio aguanta. Cada usuario virtual
espera entre 0,5 y 1,5 segundos entre peticiones, así que los usuarios
simulados no pueden generar más de unas 148 peticiones por segundo por
rápido que sea el servidor. El servicio entregó el 98-100 % de ese tope en
las dos corridas. Si el throughput se hubiera estancado por debajo del tope,
ahí sí habría saturación. No la hubo.

**La búsqueda de E2 no dolió.** Se esperaba que saliera claramente más lenta,
porque `LIKE '%texto%'` obliga a recorrer la tabla entera. Salió apenas 2 ms
por encima de E1. La razón es que **500 productos son muy pocos**: recorrer
500 filas no le cuesta nada a MySQL. El problema aparecería con 100.000.

---

## 8. Medición a través del API Gateway (Entrega 4)

Era uno de los pendientes de la Entrega 3: saber cuánto tiempo agrega el
Gateway, ya que en producción ninguna petición llega directo al servicio.

### Solo se pueden medir tres de los cinco endpoints

E3 y E5 **no pueden medirse a través del Gateway**, y no es una limitación
de la prueba sino el diseño del sistema. Las dos rutas están en la lista de
rutas internas del Gateway (`services/gateway/app/config.py`), que responde
`403 SIN_PERMISO` a cualquier cliente externo:

- `POST /api/inventario/stock/descuentos` → E3
- `POST /api/reposicion/solicitudes/automaticas` → E5

Solo las llama otro microservicio desde dentro de la red, nunca un usuario.
Medirlas por fuera daría 403 en el 100 % de las peticiones, que mide la
velocidad del rechazo y no la del servicio.

Quedan tres medibles, las tres de lectura:

| Prueba | Ruta directa | Ruta por el Gateway |
|---|---|---|
| E1 | `GET /api/inventario/productos/{id}/stock` | `GET :8080/api/inventario/productos/{id}/stock` |
| E2 | `GET /api/inventario/productos?buscar=` | `GET :8080/api/inventario/productos?buscar=` |
| E4 | `GET /api/reposicion/resumen` | `GET :8080/api/reposicion/resumen` |

Que tres de cinco endpoints no sean alcanzables desde fuera no es un
problema: es la comprobación práctica del RNF09.

### Cómo se corre

```bash
docker compose -f docker-compose.yml -f docker-compose.pruebas.yml up -d
cd perf-tests/amanda
python datos_de_prueba.py          # si no están sembrados
python ejecutar_gateway.py         # 9 pruebas, ~12 minutos
python resumen_gateway.py          # arma la tabla de abajo
```

### Estado de esta medición

La medición no se ejecutó en esta entrega. El hallazgo que dejó la preparación
sí es un resultado: dos de los cinco endpoints no son medibles desde fuera, y la
razón es el diseño del sistema, no una limitación de la prueba.

Los scripts quedan listos y parametrizados, de modo que correrla es un solo
comando y su salida se pega en esta sección. Lo que falta para cerrarla es
tiempo de máquina, no trabajo de análisis.

---

## 9. Lo que queda fuera del alcance de esta entrega

Estos pendientes de la Entrega 3 no se van a ejecutar, y se explican en la
sustentación en lugar de dejarlos sin mencionar:

- **Encontrar el límite real**, quitando la pausa entre peticiones hasta que
  aparezcan errores. Es la prueba que más diría del sistema, y la que más
  tiempo de máquina toma.
- **Repetir E2 con 100.000 productos**, que es donde el `LIKE` debería doler
  y donde se validaría un índice FULLTEXT.
- **Medir con los ocho servicios arriba**, para confirmar que los picos de
  3,4 segundos desaparecen. La explicación está razonada en la sección 4,
  pero sin medirla sigue siendo una hipótesis.
- **Atacar la cola de E3** reduciendo el tiempo que la fila de stock está
  bloqueada. Es el único cuello real que quedó, y exige cambiar la
  transacción, no la configuración.
