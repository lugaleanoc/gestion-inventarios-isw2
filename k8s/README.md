# Manifiestos de Kubernetes

El sistema se orquesta en Kubernetes (RNF04). El `docker-compose.yml` de la
raíz se conserva para desarrollo local, pero no es el despliegue de la
entrega.

**El manual de instalación completo está en [`docs/instalacion.md`](../docs/instalacion.md).**
Aquí solo va el orden de aplicación y los comandos mínimos.

## Qué hay

```
k8s/base/           el namespace jak-inventory
k8s/mysql/          el servidor MySQL compartido y su volumen
k8s/<servicio>/     ConfigMap, Secret, Deployment y Service de cada microservicio
```

Un archivo por servicio, con sus objetos separados por `---`. Así cada
integrante trabaja en archivos distintos y no hay conflictos al hacer merge.

## Orden de aplicación

Por niveles de dependencia: cada nivel solo necesita los anteriores, así que
cuando se prueba un servicio, aquello a lo que llama ya está corriendo.

```bash
# Nivel 0 — base
kubectl apply -f k8s/base/            # namespace          (Amanda)
kubectl apply -f k8s/mysql/           # MySQL y su volumen (Jasmin)

# Nivel 1 — no llaman a nadie
kubectl apply -f k8s/configuracion/   # (Jasmin)
kubectl apply -f k8s/balance/         # (Jasmin)
kubectl apply -f k8s/proveedores/     # (Kevin)

# Nivel 2 — llaman a los del nivel 1
kubectl apply -f k8s/inventario/      # (Amanda)
kubectl apply -f k8s/reposicion/      # (Amanda)

# Nivel 3 — llaman a los del nivel 2
kubectl apply -f k8s/ventas/          # (Jasmin)
kubectl apply -f k8s/reportes/        # (Kevin)

# Nivel 4 — la entrada
kubectl apply -f k8s/gateway/         # Gateway y HPA      (Kevin)
```

La primera vez MySQL tarda cerca de un minuto en ejecutar `init.sql`.
Mientras tanto los demás pods se quedan en `Init:0/1`, que es lo esperado.

## Comandos mínimos

```bash
minikube start --cpus=4 --memory=6144
minikube addons enable metrics-server

# Construir las imágenes DENTRO de minikube (si no, los pods quedan en ErrImagePull)
eval $(minikube docker-env)                                          # Linux, macOS, Git Bash
& minikube -p minikube docker-env --shell powershell | Invoke-Expression   # Windows PowerShell

docker build -t jak/inventario:1.0 services/inventario   # una por servicio, son 8

kubectl get pods -n jak-inventory
minikube service gateway-service -n jak-inventory --url
```

Los pasos completos, con los ocho `docker build`, la verificación y qué
hacer si algo falla, están en [`docs/instalacion.md`](../docs/instalacion.md).

## Si vas a agregar un servicio

Copia `k8s/inventario/inventario.yaml` y cambia cinco cosas: el nombre, la
imagen, `DB_NOMBRE`, el usuario y la clave del Secret, y las URLs del
ConfigMap. Todo lo demás se queda igual.

Tres reglas que no se pueden cambiar, porque si no los servicios dejan de
encontrarse entre sí:

- El Service se llama `<servicio>-service` y va en el namespace `jak-inventory`.
- Todos escuchan en el puerto 8000 y son `ClusterIP`, menos el Gateway.
- Las URLs entre servicios tienen la forma `http://<servicio>-service:8000`.

Y un aviso: el Gateway, Proveedores y Reportes leen las variables de la base
en inglés (`DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD`). Los otros cinco
las leen en español (`DB_PUERTO`, `DB_NOMBRE`, `DB_USUARIO`, `DB_CLAVE`),
porque así están escritos sus `app/config.py`. Si se copia un manifiesto de
un bloque al otro sin cambiar esos nombres, el servicio arranca, no
encuentra las variables, usa sus valores por defecto y falla al conectarse
con un `Access denied` que parece un problema de contraseña.

Antes de abrir el PR:

```bash
kubectl apply --dry-run=client -f k8s/<servicio>/
```
