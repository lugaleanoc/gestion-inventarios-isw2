# Manual de instalación

Cómo levantar JAK Inventory completo en Kubernetes, desde un computador sin
nada instalado hasta el sistema respondiendo por el API Gateway.

El despliegue de la entrega es Kubernetes. El `docker-compose.yml` de la
raíz se conserva solo para desarrollo local y para las pruebas de
rendimiento.

## 1. Requisitos

| Herramienta | Para qué |
|---|---|
| Docker | Construir las imágenes de los ocho microservicios |
| minikube | El clúster de Kubernetes local |
| kubectl | Hablar con el clúster |
| Git | Clonar el repositorio |

Comprobar que están:

```bash
docker --version
minikube version
kubectl version --client
```

El clúster necesita unos 6 GB de memoria libre: son nueve pods de
aplicación más el de MySQL.

## 2. Clonar y arrancar el clúster

```bash
git clone https://github.com/lugaleanoc/gestion-inventarios-isw2.git
cd gestion-inventarios-isw2

minikube start --cpus=4 --memory=6144
minikube addons enable metrics-server    # lo necesita el escalado automático
```

Con menos memoria los pods empiezan a morir por falta de recursos.

## 3. Construir las imágenes dentro de minikube

minikube tiene su propio Docker y no ve las imágenes del Docker del
computador. Si se salta este paso, los pods quedan en `ErrImagePull`.

```bash
# Linux, macOS o Git Bash
eval $(minikube docker-env)

# Windows PowerShell
& minikube -p minikube docker-env --shell powershell | Invoke-Expression
```

En esa **misma terminal**, desde la raíz del repositorio:

```bash
docker build -t jak/gateway:1.0       services/gateway
docker build -t jak/configuracion:1.0 services/configuracion
docker build -t jak/inventario:1.0    services/inventario
docker build -t jak/reposicion:1.0    services/reposicion
docker build -t jak/ventas:1.0        services/ventas
docker build -t jak/balance:1.0       services/balance
docker build -t jak/proveedores:1.0   services/proveedores
docker build -t jak/reportes:1.0      services/reportes
```

Son ocho imágenes. MySQL usa la imagen oficial `mysql:8.0` y no se
construye. Para comprobar que quedaron donde deben:

```bash
minikube image ls | grep jak/
```

## 4. Aplicar los manifiestos

Por niveles de dependencia: cada nivel solo necesita los anteriores.

```bash
# Nivel 0 — base
kubectl apply -f k8s/base/
kubectl apply -f k8s/mysql/

# Nivel 1 — servicios que no llaman a nadie
kubectl apply -f k8s/configuracion/
kubectl apply -f k8s/balance/
kubectl apply -f k8s/proveedores/

# Nivel 2 — llaman a los del nivel 1
kubectl apply -f k8s/inventario/
kubectl apply -f k8s/reposicion/

# Nivel 3 — llaman a los del nivel 2
kubectl apply -f k8s/ventas/
kubectl apply -f k8s/reportes/

# Nivel 4 — la entrada
kubectl apply -f k8s/gateway/
```

La primera vez MySQL tarda cerca de un minuto en ejecutar `init.sql`, que
crea las ocho bases con su usuario. Mientras tanto los demás pods se quedan
en `Init:0/1`: cada uno lleva un initContainer que espera a que la base
acepte conexiones. Es el comportamiento esperado, no un error.

## 5. Comprobar que quedó bien

```bash
kubectl get pods -n jak-inventory
```

Los ocho servicios y MySQL deben decir `Running`. Un servicio está bien
cuando además:

```bash
# responde /health desde dentro del clúster
kubectl run prueba --rm -it --image=busybox:1.36 -n jak-inventory \
  --restart=Never -- wget -qO- http://inventario-service:8000/health
```

Y cuando **no** responde desde fuera: solo el Gateway es alcanzable, que es
lo que exige el RNF09.

## 6. Entrar al sistema

```bash
minikube service gateway-service -n jak-inventory --url
```

Devuelve una URL como `http://127.0.0.1:52431`. Esa es la que reemplaza a
`http://localhost:8080` en la colección de Postman y en el recorrido de la
demo del README.

El primer paso siempre es registrar la empresa, porque el sistema arranca
sin datos:

```bash
URL=$(minikube service gateway-service -n jak-inventory --url)

curl -X POST $URL/api/empresas/registro \
  -H "Content-Type: application/json" \
  -d '{"nombreEmpresa":"JAK","nit":"900123456-1",
       "administrador":{"nombre":"Admin","correo":"admin@jak.test",
                        "contrasena":"Admin2026"}}'
```

## 7. Servicios por bloque

Esta sección la completa cada integrante con lo específico de sus
servicios: variables que hay que revisar, datos que haya que sembrar y
cómo comprobar que quedaron bien.

### Inventario y Reposición

Sin configuración adicional. Inventario arranca con dos réplicas y
Reposición con una.

Las tablas las crea `init_db.py` dentro del contenedor, antes de Gunicorn,
así que no hay que sembrar nada para que el servicio arranque. Para la demo,
los productos se crean por el Gateway siguiendo los pasos 5 a 7 del
recorrido del README.

Comprobación rápida, ya con el token de administrador:

```bash
curl -s $URL/api/inventario/categorias -H "Authorization: Bearer $TOKEN"
```

### Configuración, Ventas y Balance Diario

Los tres arrancan con dos réplicas. Igual que en Inventario, las tablas las
crea `init_db.py` antes de Gunicorn, así que no hay que sembrar nada.

Lo que hay que revisar en los ConfigMap:

| Servicio | Variable | Valor | Por qué importa |
|---|---|---|---|
| Ventas | `USAR_MOCK_INVENTARIO` | `"false"` | En `"true"` Ventas no llama a Inventario: inventa el precio y el stock. Solo sirve para las pruebas de rendimiento. |
| Ventas | `INVENTARIO_URL`, `BALANCE_URL` | `http://inventario-service:8000`, `http://balance-service:8000` | Si el nombre del Service no coincide, toda venta responde 503. |
| Ventas | `TIMEOUT_SEGUNDOS`, `MAX_INTENTOS` | `"3"`, `"3"` | Cuánto espera Ventas a Inventario y a Balance, y cuántas veces lo intenta. |
| Configuración | `STOCK_MINIMO_POR_DEFECTO` | `"5"` | Solo se usa si la empresa todavía no está registrada; después manda el valor de la empresa. |

Ventas depende de Inventario y de Balance, por eso se aplica en el nivel 3.
Si Balance no responde, la venta no se pierde: queda confirmada con
`estadoBalance: "pendiente"` y el ingreso se reenvía después con
`POST /api/ventas/{ventaId}/reintento-balance`.

Comprobación rápida, ya con el token de administrador:

```bash
FECHA=$(TZ=America/Bogota date +%F)

# Configuración: siempre responde, aunque el producto no exista
curl -s $URL/api/configuracion/stock-minimo/1 -H "Authorization: Bearer $TOKEN"

# Ventas: totales del mes por canal y medio de pago
curl -s $URL/api/ventas/resumen -H "Authorization: Bearer $TOKEN"

# Balance Diario: la fecha es obligatoria
curl -s "$URL/api/balance/diario?fecha=$FECHA" -H "Authorization: Bearer $TOKEN"
```

Las tres deben responder 200. El recorrido completo está en la colección de
Postman: primero las carpetas 01 (registro y login) y 07 (la demo, que crea
el local, el producto y una venta), y después 08 Configuración, 09 Ventas y
10 Balance Diario.

### Proveedores, Reportes y API Gateway

<!-- Kevin: qué revisar en estos tres, incluida la URL del NodePort. -->

## 8. Escalar

A mano:

```bash
kubectl scale deployment inventario-service --replicas=4 -n jak-inventory
kubectl get pods -n jak-inventory -w
```

Automático: el HorizontalPodAutoscaler del Gateway sube de 2 a 6 réplicas
cuando el uso de CPU pasa del 70 %.

```bash
kubectl get hpa -n jak-inventory -w
```

## 9. Apagar

```bash
kubectl delete namespace jak-inventory   # borra todo lo del proyecto
minikube stop
```

El volumen de MySQL se borra con el namespace. Para conservar los datos
entre sesiones basta con `minikube stop`, sin borrar el namespace.

## 10. Si algo falla

**Un pod dice `ErrImagePull` o `ImagePullBackOff`.** La imagen no está
dentro de minikube: se construyó en el Docker del computador. Hay que
repetir el paso 3 completo, incluido el `docker-env`, en la misma terminal.

**Un pod se queda en `Init:0/1` más de dos o tres minutos.** El
initContainer no consigue hablar con MySQL:

```bash
kubectl logs <pod> -c esperar-mysql -n jak-inventory
kubectl get pods -n jak-inventory | grep mysql
```

**Un pod dice `CrashLoopBackOff`.** Casi siempre es la conexión a la base:

```bash
kubectl logs <pod> -n jak-inventory
kubectl describe pod <pod> -n jak-inventory
```

Si el error es `Access denied`, antes de revisar la contraseña hay que
revisar **cómo se llaman las variables** en el ConfigMap y el Secret: el
Gateway, Proveedores y Reportes leen `DB_PORT`, `DB_NAME`, `DB_USER` y
`DB_PASSWORD`, mientras que los otros cinco leen `DB_PUERTO`, `DB_NOMBRE`,
`DB_USUARIO` y `DB_CLAVE`. Una clave con el nombre equivocado no llega al
código, que usa su valor por defecto y falla con un error que parece de
contraseña.

**Se cambió `init.sql` y no se ve el cambio.** MySQL solo ejecuta ese script
cuando el volumen está vacío. Hay que borrar el PVC:

```bash
kubectl delete pvc mysql-pvc -n jak-inventory
kubectl delete -f k8s/mysql/ && kubectl apply -f k8s/mysql/
```

**Se cambió código y no se ve el cambio.** Hay que reconstruir la imagen
dentro de minikube y reiniciar el Deployment:

```bash
docker build -t jak/inventario:1.0 services/inventario
kubectl rollout restart deployment inventario-service -n jak-inventory
```

**Empezar de cero:**

```bash
kubectl delete namespace jak-inventory
minikube delete && minikube start --cpus=4 --memory=6144
```
