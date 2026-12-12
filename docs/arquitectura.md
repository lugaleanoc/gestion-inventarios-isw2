# Arquitectura final — JAK Inventory

Sistema de gestión de inventarios para empresas con varios locales físicos y
tienda web, construido como ocho microservicios independientes que se
comunican por REST y se despliegan en Kubernetes.

Este documento describe la arquitectura tal como quedó implementada en la
Entrega 4. Los contratos de cada API están en `docs/api/` y el manual de
instalación en `docs/instalacion.md`.

## 1. Vista general

```mermaid
flowchart TB
    subgraph clientes[Clientes]
        PA[Panel admin]
        PV[Punto de venta]
        TW[Tienda web]
    end

    GW[API Gateway<br/>único punto de entrada<br/>valida el JWT]

    subgraph cluster[Namespace jak-inventory]
        CF[Configuración]
        IN[Inventario]
        RP[Reposición]
        PR[Proveedores]
        VE[Ventas]
        BA[Balance Diario]
        RE[Reportes]
        DB[(MySQL<br/>8 bases lógicas)]
    end

    PA & PV & TW -->|HTTP + JWT| GW
    GW --> CF & IN & RP & PR & VE & BA & RE

    VE --> IN
    VE --> BA
    IN --> RP
    IN --> CF
    IN --> PR
    RP --> IN
    RP --> PR
    RP --> CF
    RE --> CF & VE & BA & IN & RP

    CF & IN & RP & PR & VE & BA & RE & GW -.-> DB
```

Toda petición externa entra por el Gateway (RNF09). Los siete servicios
restantes son `ClusterIP`: no tienen dirección alcanzable desde fuera del
clúster. Entre ellos se hablan por REST sobre HTTP (RNF17), llamándose por
el nombre de su Service.

## 2. Los ocho microservicios

| Servicio | Responsabilidad | Requerimientos |
|---|---|---|
| **API Gateway** | Único punto de entrada. Autenticación con JWT, usuarios, roles y tiendas web. Enruta hacia los demás servicios. | RF24, RF25, RNF07, RNF09 |
| **Configuración** | Empresas y locales; reglas por empresa: stock mínimo, alertas y dashboard. | RF26, RF27, RF28, RNF19 |
| **Inventario** | Productos, categorías, bodegas, existencias y kardex. | RF01, RF02, RF04, RF05, RF09–RF14, RF17 |
| **Reposición** | Solicitudes de reposición automáticas y manuales, aprobación, órdenes de compra y recepción de mercancía. | RF06, RF18, RF19, RF20 |
| **Proveedores** | Proveedores y qué productos surte cada uno. | RF07, RF08 |
| **Ventas** | Ventas de locales físicos y tienda web, con canal y medio de pago. | RF15, RF16, RF17 |
| **Balance Diario** | Ingresos y egresos por local y medio de pago; balance del día. | RF21, RF22, RF23 |
| **Reportes y Dashboard** | Consolida datos de los demás servicios; mantiene una caché propia. | RF29, RF30, RF31 |

Los ocho son Flask sobre Gunicorn, escuchan en el puerto 8000 y exponen
`GET /health` y su documentación OpenAPI en `/docs/` (RNF08).

## 3. Comunicación entre servicios

Toda la comunicación es REST sobre HTTP (RNF17). No hay mensajería ni
eventos: se descartó en la Entrega 2 para no introducir una tecnología que
no se trabajó en clase y que habría exigido garantizar entregas y orden.

Las llamadas que existen hoy:

| Origen | Destino | Para qué |
|---|---|---|
| Ventas | Inventario | Descontar el stock al registrar una venta (RF17) |
| Ventas | Balance | Registrar el ingreso de la venta (RF21) |
| Inventario | Reposición | Avisar que un producto bajó del stock mínimo (RF18) |
| Inventario | Configuración | Leer el stock mínimo y las alertas de la empresa |
| Inventario, Reposición | Proveedores | Saber qué proveedor surte un producto |
| Reposición | Inventario | Registrar la entrada de mercancía recibida |
| Reportes | los cinco de datos | Armar cada reporte |

Una venta es el recorrido más largo del sistema: el cliente llama al
Gateway, el Gateway a Ventas, Ventas a Inventario para descontar el stock, y
Inventario avisa a Reposición si el producto quedó por debajo del mínimo; en
paralelo Ventas registra el ingreso en Balance. Cinco servicios en una sola
petición del usuario.

## 4. Seguridad e identidad

El Gateway es el único que entiende tokens. Al recibir una petición:

1. Valida el JWT y resuelve la sesión.
2. **Borra** cualquier `Authorization`, `X-Rol`, `X-Empresa-Id`,
   `X-Usuario-Id` y `X-Servicio-Origen` que venga del cliente.
3. Agrega `X-Empresa-Id`, `X-Usuario-Id` y `X-Rol` tomados de la sesión.
4. Reenvía la petición **sin** el token.

Los siete servicios restantes no validan tokens: confían en esos headers, y
eso solo es seguro porque son inalcanzables desde fuera del clúster y porque
el Gateway limpia los headers falsificables. Es la razón por la que ningún
otro servicio se expone: no es una decisión de comodidad, es la que sostiene
el modelo de seguridad.

Hay rutas que solo puede llamar otro servicio, nunca un usuario. El Gateway
las bloquea con `403 SIN_PERMISO`:

- `POST /api/inventario/stock/descuentos` y `/stock/entradas`
- `POST /api/reposicion/solicitudes/automaticas`
- `POST /api/balance/movimientos/ventas`
- `POST /api/configuracion/empresas`

Del otro lado, cada servicio comprueba `X-Servicio-Origen` y solo acepta a
los orígenes que corresponden: Balance acepta movimientos de ventas solo si
vienen de `ventas`, y Proveedores acepta lecturas internas solo de
`reposicion` e `inventario`.

La empresa viaja siempre en el header, nunca en la URL, para que un usuario
no pueda pedir datos de otra empresa cambiando un parámetro (RNF19).

## 5. Datos

Cada microservicio tiene su propia base de datos y nadie consulta la base de
otro (RNF13). No hay llaves foráneas entre servicios: las referencias
cruzadas son lógicas, es decir, un `productoId` guardado en Ventas es solo un
número, y si hace falta el producto completo se le pide a Inventario por su
API.

En Kubernetes los ocho esquemas viven en un único servidor MySQL. Dentro de
él, `docker/mysql/init.sql` crea una base y un usuario por servicio, y cada
usuario solo tiene permisos sobre su propia base: `inventario` no puede leer
`ventas_db` aunque quisiera. El aislamiento se mantiene donde importa, a
nivel de esquema y de permisos, y el clúster pasa de ocho pods de base de
datos a uno solo, que es lo que cabe en Minikube.

Los datos sobreviven a los reinicios gracias a un PersistentVolumeClaim
montado en `/var/lib/mysql`.

## 6. Despliegue en Kubernetes

Todo el sistema se despliega en el namespace `jak-inventory`. Cada
microservicio aporta cuatro objetos:

| Objeto | Para qué |
|---|---|
| **ConfigMap** | La configuración que no es secreta: nombre del servicio, host y nombre de la base, URLs de los otros servicios, parámetros de negocio. |
| **Secret** | Usuario y clave de la base, y el `JWT_SECRET` en el caso del Gateway. |
| **Deployment** | Las réplicas del servicio, con sus sondas de salud y sus límites de recursos. |
| **Service** | El nombre fijo por el que lo llaman los demás: `<servicio>-service:8000`. |

Que la configuración viva fuera de la imagen es lo que permite cumplir el
RNF14: la misma imagen corre en local, en el clúster de cualquiera del
equipo y en cualquier entorno compatible, sin tocar el código.

**Arranque ordenado.** Cada pod lleva un initContainer que espera a que
MySQL acepte conexiones antes de arrancar el servicio. Sin él, el contenedor
intenta crear sus tablas contra una base que todavía no responde, falla y el
pod queda reiniciándose. Las tablas las crea `init_db.py` en el arranque,
antes de Gunicorn, y no la aplicación: Gunicorn ejecuta el código de
arranque una vez por proceso, y con dos procesos los dos intentaban crear
las mismas tablas al tiempo.

**Salud.** Los ocho servicios exponen `/health` y lo usan en dos sondas:
`readinessProbe` decide si el pod recibe tráfico, y `livenessProbe` lo
reinicia si deja de responder. La diferencia importa en la demo: un servicio
que arranca lento no recibe peticiones hasta que está listo, en lugar de
devolver errores.

**Red.** Solo el Gateway es alcanzable desde fuera, con un Service de tipo
`NodePort`. Los otros siete son `ClusterIP`, visibles únicamente dentro del
clúster. Es la misma topología que en `docker-compose.yml`, donde solo el
Gateway publicaba el puerto 8080.

**Diferencias frente a Docker Compose.** Compose se conserva para desarrollo
local, pero no es el despliegue de la entrega. Lo que cambió: tres servidores
MySQL pasaron a uno, `depends_on` con `condition: service_healthy` pasó a
initContainers y sondas, los volúmenes con nombre pasaron a
PersistentVolumeClaims, las variables de entorno sueltas pasaron a ConfigMaps
y Secrets, y el escalado dejó de ser `docker compose up --scale` para ser
réplicas gestionadas por Kubernetes.

## 7. Aislamiento de fallos

El RNF18 pide que la caída de un servicio no crítico no impida operar a los
demás. Está resuelto en tres capas:

- **El Gateway corta la espera.** Si un servicio no responde, reintenta y
  luego abre el circuito: devuelve `503 SERVICIO_NO_DISPONIBLE` en lugar de
  dejar la petición colgada. Mientras el circuito está abierto no sigue
  insistiendo contra un servicio caído.
- **Reportes degrada en vez de fallar.** Cada respuesta trae
  `fuentesNoDisponibles`, `desdeCache` y `generadoEn`. Si Inventario no
  responde, el dashboard sale con los datos de ventas y de balance, dice qué
  fuente faltó, y el usuario ve un reporte incompleto en lugar de un error.
- **Ventas no pierde la venta.** Si Balance no responde, la venta queda
  registrada igual y se puede reintentar después el movimiento de balance
  con `POST /api/ventas/{ventaId}/reintento-balance`. Se prefirió registrar
  la venta y reconciliar después antes que rechazarla.

En Kubernetes se suma una cuarta capa: si un pod muere, el Deployment lo
repone, y mientras tanto el Service manda el tráfico a las réplicas que
quedan.

## 8. Escalado

Dos mecanismos, los dos gestionados por Kubernetes:

- **Manual**, con `kubectl scale deployment <servicio> --replicas=N`.
- **Automático**, con un HorizontalPodAutoscaler sobre el Gateway, que sube
  de 2 a 6 réplicas cuando el uso de CPU pasa del 70 %.

El número de réplicas de cada servicio responde a lo que midieron las
pruebas de rendimiento, no a un valor por defecto: Inventario arranca con
dos porque es el que más tráfico recibe (cada venta pasa por él), y
Reposición con una porque solo actúa cuando un producto baja del mínimo.

Los servicios son sin estado: no guardan nada en memoria entre peticiones,
todo está en su base. Por eso se pueden replicar copiando el pod. MySQL no:
una base relacional no se escala así, y por eso su Deployment tiene una sola
réplica.

## 9. Observabilidad

Cada servicio escribe sus logs a la salida estándar con
`PYTHONUNBUFFERED=1`, y Gunicorn registra cada petición con
`--access-logfile -`. Eso hace que todo sea consultable con
`kubectl logs <pod> -n jak-inventory`, sin entrar al contenedor (RNF10).
El Gateway registra además los fallos de cada servicio y los reintentos.

Las métricas básicas salen de `metrics-server`, que es el mismo componente
que alimenta al escalador automático: `kubectl top pods -n jak-inventory`
muestra el consumo real de CPU y memoria de cada pod.

## 10. Decisiones y por qué

| Decisión | Alternativa descartada | Razón |
|---|---|---|
| Microservicios | Monolito | Los dominios tienen ritmos distintos: Ventas recibe carga constante y Reportes picos puntuales. Separarlos permite escalar solo lo que hace falta y que un fallo en Reportes no tumbe las ventas. |
| Solo REST | Mensajería con eventos | Es lo trabajado en clase (RNF15). Una cola habría exigido garantizar entregas y orden, con un componente más que mantener y sustentar. |
| Gateway propio | Kong u otro | El enunciado lo prohíbe (RNF09), y construirlo obligó a resolver nosotros la autenticación, el enrutamiento y el aislamiento de fallos. |
| Autenticación solo en el Gateway | Un microservicio de Usuarios | Se eliminó en la Entrega 2: tener la sesión en el mismo sitio que el enrutamiento evita una llamada extra en cada petición y un punto de fallo más. |
| Un MySQL con ocho bases | Un MySQL por servicio | Ocho pods de base de datos no caben en Minikube. El aislamiento se mantiene por esquema y por permisos, que es donde importa. |
| Identidad en headers | Validar el token en cada servicio | Evita repetir la lógica de JWT ocho veces. Es seguro porque los servicios son inalcanzables desde fuera y el Gateway limpia los headers que manda el cliente. |
| Referencias lógicas entre servicios | Llaves foráneas | Una llave foránea entre bases de servicios distintos los acoplaría: no se podrían desplegar ni migrar por separado. |
| Dos procesos de Gunicorn por contenedor | Uno solo, o muchos | Lo midieron las pruebas de rendimiento. Con uno, las escrituras se encolaban; con más, la memoria por pod crecía sin mejorar el p95. |
