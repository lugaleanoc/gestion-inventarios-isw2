# JAK Inventory

Sistema de gestión de inventarios para empresas con varios locales y tienda
web, construido como ocho microservicios que se comunican por REST y se
despliegan en Kubernetes.

El sistema es una API: toda su funcionalidad se recorre desde la consola con
`curl`, y así está escrito el guion de la demo. Incluye además una interfaz
web que consume esa misma API a través del Gateway, descrita al final de este
documento.

## Qué hay dentro

Ocho microservicios, cada uno con su base de datos y su contrato OpenAPI:

| Servicio | Qué hace |
|---|---|
| **API Gateway** | Único punto de entrada. Login, tokens JWT, usuarios y roles |
| **Configuración** | Empresas, locales, stock mínimo y alertas de cada empresa |
| **Inventario** | Productos, categorías, bodegas, existencias y kardex |
| **Reposición** | Solicitudes de reposición, aprobación, órdenes y recepción |
| **Proveedores** | Proveedores y qué productos surte cada uno |
| **Ventas** | Ventas de local físico y tienda web, con canal y medio de pago |
| **Balance Diario** | Ingresos y egresos por local y medio de pago |
| **Reportes** | Dashboard y reportes, con caché propia |

## Requisitos

- Docker
- minikube
- kubectl

```bash
docker --version && minikube version && kubectl version --client
```

El clúster necesita unos 6 GB de memoria libre. El manual completo, con la
sección de qué hacer si algo falla, está en
[`docs/instalacion.md`](docs/instalacion.md).

---

## 1. Levantar todo el sistema

```bash
minikube start --cpus=4 --memory=6144
minikube addons enable metrics-server
```

**Construir las imágenes dentro de minikube.** minikube tiene su propio Docker
y no ve las imágenes del computador; si se salta este paso, los pods quedan en
`ErrImagePull`.

```bash
eval $(minikube docker-env)                                               # Linux, macOS, Git Bash
& minikube -p minikube docker-env --shell powershell | Invoke-Expression  # Windows PowerShell
```

En **esa misma terminal**, desde la raíz del repositorio:

```bash
for s in gateway configuracion inventario reposicion ventas balance proveedores reportes; do
  docker build -t jak/$s:1.0 services/$s
done
```

En PowerShell:

```powershell
foreach ($s in "gateway","configuracion","inventario","reposicion","ventas","balance","proveedores","reportes") {
  docker build -t "jak/${s}:1.0" "services/$s"
}
```

**Aplicar los manifiestos**, por niveles de dependencia:

```bash
kubectl apply -f k8s/base/            # namespace
kubectl apply -f k8s/mysql/           # base de datos y su volumen

kubectl apply -f k8s/configuracion/   # no llaman a nadie
kubectl apply -f k8s/balance/
kubectl apply -f k8s/proveedores/

kubectl apply -f k8s/inventario/      # llaman a los anteriores
kubectl apply -f k8s/reposicion/

kubectl apply -f k8s/ventas/
kubectl apply -f k8s/reportes/

kubectl apply -f k8s/gateway/         # la entrada, y el HPA
```

La primera vez MySQL tarda cerca de un minuto en crear las ocho bases. Mientras
tanto los demás pods se quedan en `Init:0/1`: cada uno espera a que la base
acepte conexiones. Es lo esperado.

## 2. Comprobar que funciona

```bash
kubectl get pods -n jak-inventory
```

Los nueve deben decir `Running`. Para seguir el arranque en vivo:

```bash
kubectl get pods -n jak-inventory -w
```

**La URL de entrada.** Solo el Gateway es alcanzable desde fuera:

```bash
minikube service gateway-service -n jak-inventory --url
```

Con el driver de Docker ese comando abre un túnel y **se queda ocupando la
terminal**: déjalo corriendo en una ventana aparte y copia la URL. En la
terminal donde vas a trabajar:

```bash
URL=http://127.0.0.1:XXXXX      # la que imprimió el comando
curl -s $URL/health
```

Debe responder `{"servicio": "gateway", "estado": "ok"}`.

**Que los demás no respondan desde fuera es parte de la prueba.** Desde dentro
del clúster sí responden:

```bash
kubectl run prueba --rm -it --image=busybox:1.36 -n jak-inventory \
  --restart=Never -- wget -qO- http://inventario-service:8000/health
```

## 3. Ver los logs

```bash
kubectl logs -f deployment/gateway-service -n jak-inventory
kubectl logs deployment/inventario-service -n jak-inventory --tail=40
```

---

## 4. El guion de la demo

Once pasos, todos desde la consola contra `$URL`. Cada uno enseña una parte
distinta del sistema. El recorrido completo toma unos ocho minutos.

### Paso 1 — Registrar la empresa y entrar

```bash
curl -s -X POST $URL/api/empresas/registro \
  -H "Content-Type: application/json" \
  -d '{"nombreEmpresa":"JAK Demo","nit":"900123456",
       "administrador":{"nombre":"Amanda","correo":"admin@jak.co","contrasena":"Clave1234"}}'
```

```bash
TOKEN=$(curl -s -X POST $URL/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"correo":"admin@jak.co","contrasena":"Clave1234"}' \
  | python3 -c "import sys,json;print(json.load(sys.stdin)['token'])")

echo $TOKEN
```

A partir de aquí todas las peticiones llevan `-H "Authorization: Bearer $TOKEN"`.

**Qué mostrar:** el token es lo único que viaja desde afuera. El Gateway lo
valida y hacia adentro reenvía solo tres cabeceras con la empresa, el usuario y
el rol; el token no sigue de largo.

### Paso 2 — El Gateway bloquea las rutas internas

```bash
curl -i -X POST $URL/api/inventario/stock/descuentos \
  -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d '{"ventaId":1,"items":[]}'
```

Debe responder **403 SIN_PERMISO**. Esa ruta solo la llama Ventas por la red
interna. Es la demostración de que el Gateway no es un simple reenviador.

### Paso 3 — Configuración: crear un local

```bash
curl -s -X POST $URL/api/configuracion/locales \
  -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d '{"nombre":"Local Centro","ciudad":"Manizales"}'
```

Anota el `localId`.

### Paso 4 — Proveedores: crear un proveedor

```bash
curl -s -X POST $URL/api/proveedores \
  -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d '{"nombre":"Papelera del Eje","nit":"800999111"}'
```

Anota el `proveedorId`.

### Paso 5 — Inventario: categoría, bodega y producto

```bash
curl -s -X POST $URL/api/inventario/categorias \
  -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d '{"nombre":"Cuadernos"}'

curl -s -X POST $URL/api/inventario/bodegas \
  -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d '{"nombre":"Bodega principal","localId":1}'

curl -s -X POST $URL/api/inventario/productos \
  -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d '{"codigo":"CUA-100","nombre":"Cuaderno 100 hojas","categoriaId":1,
       "unidadMedida":"unidad","precio":12500,"proveedorId":1}'
```

**Qué mostrar:** al crear el producto, Inventario llama a Proveedores por REST
para comprobar que ese proveedor existe. Está en otra base de datos y MySQL no
puede verificarlo con una llave foránea.

### Paso 6 — Entrada de mercancía y kardex

```bash
curl -s -X POST $URL/api/inventario/movimientos \
  -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d '{"tipo":"entrada","productoId":1,"bodegaId":1,"cantidad":12,
       "motivo":"Compra inicial"}'

curl -s "$URL/api/inventario/movimientos?productoId=1" \
  -H "Authorization: Bearer $TOKEN"
```

**Qué mostrar:** cada movimiento queda con quién lo hizo y cuándo, y el kardex
no se edita ni se borra nunca (RNF20).

### Paso 7 — Fijar el stock mínimo

```bash
curl -s -X PUT $URL/api/configuracion/stock-minimo/1 \
  -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d '{"stockMinimo":10}'
```

### Paso 8 — Una venta que recorre tres servicios

```bash
curl -s -X POST $URL/api/ventas \
  -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d '{"localId":1,"bodegaId":1,"canal":"tienda_fisica","medioPago":"efectivo",
       "items":[{"productoId":1,"cantidad":5}]}'
```

Esa sola petición hace tres cosas:

```bash
curl -s "$URL/api/inventario/stock/productos/1" \
  -H "Authorization: Bearer $TOKEN"          # el stock bajó de 12 a 7

curl -s "$URL/api/balance/diario?localId=1&fecha=$(date +%F)" \
  -H "Authorization: Bearer $TOKEN"          # el ingreso quedó registrado

curl -s $URL/api/inventario/alertas \
  -H "Authorization: Bearer $TOKEN"          # 7 está bajo el mínimo de 10
```

### Paso 9 — El sistema reacciona solo

Al quedar bajo el mínimo, Inventario le avisó a Reposición **sin que nadie lo
pidiera**:

```bash
curl -s $URL/api/reposicion/solicitudes \
  -H "Authorization: Bearer $TOKEN"
```

Debe haber una solicitud `pendiente` de origen `automatica`, creada por
`inventario`. Es el momento más vistoso de la demo.

```bash
curl -s -X POST $URL/api/reposicion/solicitudes/1/aprobacion \
  -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" -d '{}'

curl -s -X POST $URL/api/reposicion/ordenes \
  -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d '{"solicitudId":1}'

curl -s -X POST $URL/api/reposicion/ordenes/1/recepcion \
  -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d '{"bodegaId":1,"cantidadRecibida":23}'

curl -s "$URL/api/inventario/stock/productos/1" \
  -H "Authorization: Bearer $TOKEN"          # el stock subió a 30
```

El círculo se cierra: una venta terminó en una orden de compra recibida.
La orden es por 23 unidades (la cantidad sugerida) y la recepción debe coincidir: el stock queda en 7 + 23 = 30.

### Paso 10 — Aislamiento de fallos

```bash
curl -s $URL/api/reportes/dashboard -H "Authorization: Bearer $TOKEN"
```

Ahora se apaga Balance Diario bajando sus réplicas a cero:

```bash
kubectl scale deployment balance-service --replicas=0 -n jak-inventory
kubectl get pods -n jak-inventory | grep balance      # ya no hay ninguno

curl -s $URL/api/reportes/dashboard -H "Authorization: Bearer $TOKEN"
```

Responde igual, con `fuentesNoDisponibles` indicando que Balance no contestó.
**La caída de un servicio no crítico no tumba el sistema** (RNF18).

Nota: Reportes guarda las respuestas en caché 60 s (`CACHE_TTL_SEGUNDOS`), así que `fuentesNoDisponibles` puede tardar hasta un minuto en aparecer tras apagar Balance. Si no aparece, espera y repite la consulta.

```bash
kubectl scale deployment balance-service --replicas=2 -n jak-inventory
```

### Paso 11 — Escalar

A mano, cualquier servicio:

```bash
kubectl scale deployment inventario-service --replicas=4 -n jak-inventory
kubectl get pods -n jak-inventory -w
```

Cuatro copias de Inventario atendiendo, y el Service repartiendo entre ellas
sin que nadie reconfigure nada (RNF05).

Y automático, sobre el Gateway:

```bash
kubectl get hpa -n jak-inventory
```

Sube de 2 a 6 réplicas cuando la CPU pasa del 70 %.

```bash
kubectl scale deployment inventario-service --replicas=2 -n jak-inventory
```

---

## 5. Los contratos de las APIs

Cada servicio publica su contrato OpenAPI en `/docs`, pero como no están
expuestos hay que abrirle el puerto a uno por un momento:

```bash
kubectl port-forward deployment/inventario-service 8001:8000 -n jak-inventory
```

Y abrir `http://localhost:8001/docs/`. Los ocho archivos también están en
[`docs/api/`](docs/api/).

## 6. Apagar

```bash
kubectl delete namespace jak-inventory    # borra todo lo del proyecto
minikube stop                             # conserva el clúster para la próxima
```

## 7. Pruebas de rendimiento

Cada integrante tiene las suyas en `perf-tests/<nombre>/`, con su plan, sus
scripts, sus resultados y su análisis. Se ejecutan en Docker Compose, no en
Kubernetes, para que la comparación antes/después sea entre iguales.

## 8. Si algo falla

El detalle está en [`docs/instalacion.md`](docs/instalacion.md). Lo más común:

| Síntoma | Causa |
|---|---|
| `ErrImagePull` | Las imágenes se construyeron fuera de minikube. Repetir el paso del `docker-env` y reconstruir |
| `Init:0/1` por más de tres minutos | El pod no alcanza a MySQL: `kubectl logs <pod> -c esperar-mysql -n jak-inventory` |
| `CrashLoopBackOff` con `Access denied` | Un nombre de variable del ConfigMap no coincide con el que lee el servicio |
| El `curl` no conecta | El túnel de `minikube service` se cerró. Volver a abrirlo y copiar la URL nueva |

## Estructura del repositorio

```
services/<servicio>/        código, Dockerfile y pruebas de cada microservicio
docs/api/                   los ocho contratos OpenAPI
docs/postman/               colección de Postman
docs/arquitectura.md        arquitectura final del sistema
docs/instalacion.md         manual de instalación en Kubernetes
k8s/base/                   el namespace jak-inventory
k8s/mysql/                  el servidor MySQL compartido y su volumen
k8s/<servicio>/             ConfigMap, Secret, Deployment y Service de cada
                            microservicio (el Gateway además trae el HPA)
k8s/README.md               orden de aplicación de los manifiestos
docker/mysql/               script de inicio de MySQL
perf-tests/<nombre>/        pruebas de rendimiento de cada integrante
tools/                      utilidades: prueba de humo del sistema, generador
                            de la colección de Postman, scripts para levantar
                            y apagar en local, y servicios simulados (mocks)
docker-compose.yml          levanta todo el sistema
docker-compose.pruebas.yml  abre puertos, solo para medir y ver los Swagger
```

## Interfaz web

La interfaz es una aplicación React (Vite) que se sirve con Nginx. Nginx entrega las páginas y reenvía todo lo que empieza por `/api` al API Gateway, así que el navegador siempre habla con un solo origen y no hace falta configurar CORS.

### Cómo levantarla

```bash
docker compose up -d --build
```

Cuando `docker compose ps` muestre los 12 contenedores sanos, abrir http://localhost:3000.

En un sistema nuevo no hay usuarios: en la pantalla de acceso se usa la pestaña de registrar empresa, que crea la empresa y su administrador y entra directamente.

### Qué incluye

| Sección | Qué se puede hacer |
|---|---|
| Configuración | Datos de la empresa, locales, usuarios, tiendas web, stock mínimo, alertas y métricas del dashboard |
| Proveedores | Alta, edición y baja de proveedores; productos que surte cada uno |
| Inventario | Productos, categorías, bodegas, stock, movimientos (kardex) y alertas e indicadores |
| Ventas y balance | Registrar ventas, lista y resumen, balance diario, movimientos de caja con ajustes y reporte por período |
| Reposición | Solicitudes (aprobar, rechazar, crear manuales), órdenes de compra (generar, recibir, cancelar) y resumen |
| Dashboard | Reportes de ventas, inventario, agotados, reposiciones y balance, y resumen por local |

La interfaz muestra al usuario los errores que devuelve el sistema. Los permisos los decide el servidor según el rol (administrador, vendedor, encargado de bodega); la interfaz no los duplica.

### Dashboard y caché

Los reportes se guardan en caché unos 60 segundos. Cada pantalla indica si los datos vienen de la caché y tiene el botón **Actualizar ahora** para pedirlos de nuevo. Si un servicio no responde, el reporte se entrega igual con lo disponible y se avisa cuál servicio falló (aislamiento de fallos, RNF18).

### Desarrollo

Para trabajar en la interfaz con recarga automática, sin reconstruir la imagen (requiere Node 20):

```bash
cd frontend
npm install
npm run dev
```

Se abre en http://localhost:5173 y reenvía `/api` al Gateway en `http://localhost:8080` (se cambia con la variable `GATEWAY_URL`). El detalle está en `frontend/README.md`.
