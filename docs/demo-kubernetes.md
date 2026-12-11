# Guion de la demo en Kubernetes

Este guion es el mismo recorrido de 11 pasos del README, pero sobre el clúster
de Kubernetes en lugar de Docker Compose. Los comandos `curl` no cambian: solo
la dirección del Gateway, que en todo el guion se escribe como la variable
`$GW` (se define en la sección 0 según el entorno).

Los bloques usan sintaxis `bash` (Git Bash o WSL), igual que el README.

---

## 0. Antes de empezar

Hay dos formas de tener el clúster. Los manifiestos son los mismos; cambian la
preparación y la dirección del Gateway. La instalación completa está en
[`docs/instalacion.md`](instalacion.md).

### Opción A — minikube (la del manual del equipo)

```bash
minikube start --cpus=4 --memory=6144
minikube addons enable metrics-server
```

Las imágenes se construyen dentro de minikube (ver sección 1). El Gateway no
queda en `localhost:30080`: minikube da su propia dirección, y en Windows con
el driver Docker la terminal queda abierta mientras dure el túnel.

```bash
GW=$(minikube service gateway-service -n jak-inventory --url)
```

### Opción B — Kubernetes de Docker Desktop

Para PC con poca memoria (se probó en uno de 7,7 GB, donde minikube no
arrancó). Settings → Kubernetes → Enable Kubernetes, modo kubeadm:

```bash
kubectl config use-context docker-desktop
kubectl get nodes
```

Debe aparecer `docker-desktop` en estado `Ready`. Aquí las imágenes que se
construyen con `docker build` ya las ve el clúster, y el Gateway queda en:

```bash
GW=http://localhost:30080
```

Metrics-server no viene instalado. Se instala una sola vez y se le permiten
los certificados locales de Docker Desktop:

```bash
kubectl apply -f https://github.com/kubernetes-sigs/metrics-server/releases/latest/download/components.yaml

kubectl patch deployment metrics-server -n kube-system --type=json \
  -p '[{"op":"add","path":"/spec/template/spec/containers/0/args/-","value":"--kubelet-insecure-tls"}]'
```

Si Kubernetes no arranca y `kubectl` dice que el certificado no es válido
todavía, es el reloj de Windows desajustado: se sincroniza la hora y se usa
Reset Kubernetes Cluster.

---

## 1. Levantar todo el sistema

Desde la raíz del repositorio.

Con la opción A (minikube), primero se apunta Docker al de minikube; si no, los
pods quedan en `ErrImagePull`:

```bash
eval $(minikube docker-env)                                                # Linux, macOS, Git Bash
& minikube -p minikube docker-env --shell powershell | Invoke-Expression   # Windows PowerShell
```

Con la opción B no hace falta: el clúster usa el Docker local
(`imagePullPolicy: IfNotPresent`).

Construir las ocho imágenes (una vez; las siguientes veces ya están):

```bash
for s in configuracion inventario reposicion ventas balance proveedores reportes gateway; do
  docker build -t jak/$s:1.0 services/$s
done
```

Crear el namespace y MySQL, y esperar a que esté listo (la primera vez tarda
cerca de un minuto en ejecutar `init.sql`):

```bash
kubectl apply -f k8s/base/
kubectl apply -f k8s/mysql/
kubectl rollout status deployment/mysql -n jak-inventory --timeout=180s
```

Desplegar los servicios por niveles de dependencia, el mismo orden de
`k8s/README.md` (cada carpeta trae ConfigMap, Secret, Deployment y Service; la
del Gateway además trae el HPA):

```bash
kubectl apply -f k8s/configuracion/ -f k8s/balance/ -f k8s/proveedores/   # nivel 1
kubectl apply -f k8s/inventario/ -f k8s/reposicion/                        # nivel 2
kubectl apply -f k8s/ventas/ -f k8s/reportes/                              # nivel 3
kubectl apply -f k8s/gateway/                                              # nivel 4
```

Comprobar que todo está arriba:

```bash
kubectl get pods -n jak-inventory
```

Cada servicio debe tener 2 pods en `1/1 Running`, más el de `mysql`. Mientras
arrancan pasan por `Init:0/1`: es el `initContainer` esperando a MySQL.

---

## 2. Comprobar que funciona

### El Gateway responde

```bash
curl $GW/health
```

Debe responder `{"estado":"ok","servicio":"api-gateway"}`.

### Cada microservicio responde por dentro

Los servicios son `ClusterIP`: no se pueden alcanzar desde afuera. Se les
pregunta desde dentro de uno de sus pods:

```bash
for s in configuracion inventario reposicion ventas balance proveedores reportes; do
  printf "%-16s " "$s"
  kubectl exec -n jak-inventory deployment/$s-service -- python -c "import urllib.request;print(urllib.request.urlopen('http://localhost:8000/health').read().decode())"
done
```

Los siete deben responder `"estado":"ok"`. Demuestra de un golpe que están
sanos y que solo el Gateway es accesible desde afuera.

### Ver los logs

```bash
kubectl logs -f deployment/inventario-service -n jak-inventory
kubectl logs deployment/gateway-service -n jak-inventory --tail=50
```

Con dos réplicas, `kubectl logs deployment/...` muestra una de ellas. Los logs
salen en JSON, una línea por petición, con `servicio`, `nivel`, `mensaje` y
`requestId` (RNF10).

---

## 3. Recorrido completo

Todo se hace desde la consola contra el Gateway (`$GW`, definido en la
sección 0). Cada paso deja
ver una parte distinta del sistema.

### Paso 1 — Registrar la empresa y entrar

```bash
curl -s -X POST $GW/api/empresas/registro \
  -H "Content-Type: application/json" \
  -d '{"nombreEmpresa":"JAK Demo","nit":"900123456",
       "administrador":{"nombre":"Amanda","correo":"admin@jak.co","contrasena":"Clave1234"}}'
```

```bash
TOKEN=$(curl -s -X POST $GW/api/auth/login \
  -H "Content-Type: application/json" \
  -d '{"correo":"admin@jak.co","contrasena":"Clave1234"}' \
  | python3 -c "import sys,json;print(json.load(sys.stdin)['token'])")

echo $TOKEN
```

A partir de aquí todas las peticiones llevan `-H "Authorization: Bearer $TOKEN"`.

**Qué mostrar:** el token es lo único que viaja desde afuera. El Gateway lo
valida y hacia adentro reenvía solo tres cabeceras con la empresa, el usuario
y el rol.

### Paso 2 — El Gateway bloquea las rutas internas

```bash
curl -i -X POST $GW/api/inventario/stock/descuentos \
  -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d '{"ventaId":1,"items":[]}'
```

Debe responder **403**. Esa ruta solo la puede llamar el servicio de Ventas por
la red interna. Es la demostración de que el Gateway no es solo un reenviador.

### Paso 3 — Configuración: crear un local

```bash
curl -s -X POST $GW/api/configuracion/locales \
  -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d '{"nombre":"Local Centro","ciudad":"Manizales"}'
```

Anota el `localId` que devuelve.

### Paso 4 — Proveedores: crear un proveedor

```bash
curl -s -X POST $GW/api/proveedores \
  -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d '{"nombre":"Papelera del Eje","nit":"800999111"}'
```

Anota el `proveedorId`.

### Paso 5 — Inventario: categoría, bodega y producto

```bash
curl -s -X POST $GW/api/inventario/categorias \
  -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d '{"nombre":"Cuadernos"}'

curl -s -X POST $GW/api/inventario/bodegas \
  -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d '{"nombre":"Bodega principal","localId":1}'

curl -s -X POST $GW/api/inventario/productos \
  -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d '{"codigo":"CUA-100","nombre":"Cuaderno 100 hojas","categoriaId":1,
       "unidadMedida":"unidad","precio":12500,"proveedorId":1}'
```

**Qué mostrar:** al crear el producto, Inventario llama a Proveedores por REST
para comprobar que ese proveedor existe, porque está en otra base de datos y
MySQL no puede verificarlo. En Kubernetes esa llamada resuelve el nombre
`proveedores-service` con el DNS interno del clúster.

### Paso 6 — Entrada de mercancía y kardex

```bash
curl -s -X POST $GW/api/inventario/movimientos \
  -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d '{"tipo":"entrada","productoId":1,"bodegaId":1,"cantidad":12,
       "motivo":"Compra inicial"}'

curl -s "$GW/api/inventario/movimientos?productoId=1" \
  -H "Authorization: Bearer $TOKEN"
```

**Qué mostrar:** cada movimiento queda con quién lo hizo y cuándo, y el kardex
no se edita ni se borra nunca (RNF20).

### Paso 7 — Fijar el stock mínimo

```bash
curl -s -X PUT $GW/api/configuracion/stock-minimo/1 \
  -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d '{"stockMinimo":10}'
```

### Paso 8 — Una venta que recorre tres servicios

```bash
curl -s -X POST $GW/api/ventas \
  -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d '{"localId":1,"bodegaId":1,"canal":"tienda_fisica","medioPago":"efectivo",
       "items":[{"productoId":1,"cantidad":5}]}'
```

Esa sola petición hace tres cosas:

```bash
curl -s "$GW/api/inventario/stock/productos/1" \
  -H "Authorization: Bearer $TOKEN"          # el stock bajó de 12 a 7

curl -s "$GW/api/balance/diario?localId=1" \
  -H "Authorization: Bearer $TOKEN"          # el ingreso quedó registrado

curl -s $GW/api/inventario/alertas \
  -H "Authorization: Bearer $TOKEN"          # 7 está bajo el mínimo de 10
```

### Paso 9 — El sistema reacciona solo

Al quedar bajo el mínimo, Inventario le avisó a Reposición **sin que nadie lo
pidiera**:

```bash
curl -s $GW/api/reposicion/solicitudes \
  -H "Authorization: Bearer $TOKEN"
```

Debe haber una solicitud `pendiente` de origen `automatica`, creada por
`inventario`. Es el momento más vistoso de la demo.

```bash
curl -s -X POST $GW/api/reposicion/solicitudes/1/aprobacion \
  -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" -d '{}'

curl -s -X POST $GW/api/reposicion/ordenes \
  -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d '{"solicitudId":1}'

curl -s -X POST $GW/api/reposicion/ordenes/1/recepcion \
  -H "Authorization: Bearer $TOKEN" -H "Content-Type: application/json" \
  -d '{"bodegaId":1,"cantidadRecibida":30}'

curl -s "$GW/api/inventario/stock/productos/1" \
  -H "Authorization: Bearer $TOKEN"          # el stock subió a 37
```

El círculo se cierra: una venta terminó en una orden de compra recibida.

### Paso 10 — Reportes y aislamiento de fallos

```bash
curl -s $GW/api/reportes/dashboard \
  -H "Authorization: Bearer $TOKEN"
```

Ahora se apaga un servicio (se bajan sus réplicas a cero) y se vuelve a pedir
el reporte:

```bash
kubectl scale deployment/balance-service --replicas=0 -n jak-inventory
kubectl get pods -n jak-inventory

curl -s $GW/api/reportes/dashboard \
  -H "Authorization: Bearer $TOKEN"
```

Responde igual, con el campo `fuentesNoDisponibles` indicando que Balance no
contestó. **La caída de un servicio no tumba el sistema** (RNF18).

Reportes guarda las respuestas en caché 60 segundos. Si la respuesta sale
completa y sin `fuentesNoDisponibles`, es la caché: espera un minuto y repite
la petición. La primera petición tras apagar el servicio puede tardar unos
segundos por los reintentos del Gateway.

Volver a encender el servicio:

```bash
kubectl scale deployment/balance-service --replicas=2 -n jak-inventory
kubectl rollout status deployment/balance-service -n jak-inventory
```

### Paso 11 — Escalar un servicio

**Escalado manual (RNF05).** Se suben las copias de Inventario sin tocar a los
demás:

```bash
kubectl scale deployment/inventario-service --replicas=4 -n jak-inventory
kubectl get pods -n jak-inventory
```

Cuatro copias de Inventario atendiendo. Para volver al estado base:

```bash
kubectl scale deployment/inventario-service --replicas=2 -n jak-inventory
```

**Escalado automático.** El Gateway tiene un HorizontalPodAutoscaler: sube de 2
a 6 réplicas cuando el CPU pasa del 70 %.

```bash
kubectl get hpa -n jak-inventory
```

Debe mostrar `cpu: <n>%/70%`, mínimo 2, máximo 6. No se escala el Gateway a
mano, porque el HPA lo corregiría.

Con carga real (desde `perf-tests/kevin`), en una segunda terminal se observa
el HPA mientras Locust genera tráfico:

```bash
kubectl get hpa -n jak-inventory -w
```

La evidencia de una corrida ya hecha, con el ciclo 2 → 4 → 6 → 2 réplicas,
está en `perf-tests/kevin/evidencia-hpa.txt` y `evidencia-hpa.png`.

---

## 4. Ver la documentación de las APIs

Cada servicio publica su contrato OpenAPI en `/docs`. Como los servicios no
están expuestos, se abre un túnel temporal con `port-forward` (una terminal por
servicio, se corta con `Ctrl + C`):

```bash
kubectl port-forward svc/inventario-service 8001:8000 -n jak-inventory
```

| Servicio | Comando de `port-forward` | Swagger |
|---|---|---|
| Inventario | `kubectl port-forward svc/inventario-service 8001:8000 -n jak-inventory` | http://localhost:8001/docs/ |
| Reposición | `kubectl port-forward svc/reposicion-service 8002:8000 -n jak-inventory` | http://localhost:8002/docs/ |
| Configuración | `kubectl port-forward svc/configuracion-service 8003:8000 -n jak-inventory` | http://localhost:8003/docs/ |
| Ventas | `kubectl port-forward svc/ventas-service 8004:8000 -n jak-inventory` | http://localhost:8004/docs/ |
| Balance Diario | `kubectl port-forward svc/balance-service 8005:8000 -n jak-inventory` | http://localhost:8005/docs/ |

Los contratos en texto están en `docs/api/`.

---

## 5. Si algo falla

| Síntoma | Causa probable | Qué hacer |
|---|---|---|
| Pod en `ErrImagePull` o `ImagePullBackOff` | La imagen `jak/<servicio>:1.0` no está construida | Ejecutar el `docker build` del servicio y luego `kubectl rollout restart deployment/<servicio>-service -n jak-inventory` |
| Pod en `Init:0/1` por mucho tiempo | MySQL todavía no está listo | `kubectl get pods -n jak-inventory` y esperar al pod `mysql` en `1/1` |
| `kubectl` dice `certificate has expired or is not yet valid` | El reloj de Windows estaba desajustado cuando arrancó el clúster | Sincronizar la hora y usar Settings → Kubernetes → Reset Kubernetes Cluster |
| `TARGETS` del HPA en `<unknown>` | metrics-server no instalado o aún sin datos | Instalarlo (sección 0) y esperar un minuto |
| Un pod se reinicia bajo carga | La sonda `liveness` tardó demasiado en responder | Revisar con `kubectl describe pod <pod> -n jak-inventory` |
