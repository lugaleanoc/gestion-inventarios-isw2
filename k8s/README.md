# Despliegue en Kubernetes

Esta carpeta tiene los manifiestos con los que el sistema se despliega en
Kubernetes (RNF04). El `docker-compose.yml` de la raiz sigue existiendo,
pero solo para desarrollo local: la orquestacion de la entrega es esta.

## Que hay aqui

```
k8s/base/           el namespace jak-inventory
k8s/mysql/          el servidor MySQL compartido y su volumen
k8s/<servicio>/     ConfigMap, Secret, Deployment y Service de cada microservicio
```

Un archivo por servicio, con todos sus objetos separados por `---`. Asi cada
integrante trabaja en archivos distintos y no hay conflictos al hacer merge.

## Una sola base de datos, ocho bases logicas

Los ocho microservicios se conectan al mismo servidor MySQL, que responde en
el nombre `mysql`. Dentro de ese servidor, `docker/mysql/init.sql` crea una
base y un usuario por servicio, y cada usuario solo tiene permisos sobre su
propia base: ningun microservicio puede leer los datos de otro.

Se escogio asi, y no un MySQL por servicio, porque en Minikube ocho pods de
base de datos no caben: el aislamiento que pide el enunciado se mantiene a
nivel de base y de usuario, que es donde importa.

## 1. Arrancar el cluster

```bash
minikube start --cpus=4 --memory=6144
minikube addons enable metrics-server    # lo necesita el escalado automatico
```

Con menos memoria los pods empiezan a morir por falta de recursos.

## 2. Construir las imagenes DENTRO de Minikube

Minikube tiene su propio Docker y no ve las imagenes del Docker del PC. Si
se salta este paso, los pods quedan en `ErrImagePull`.

```bash
# Linux, macOS o Git Bash
eval $(minikube docker-env)

# Windows PowerShell
& minikube -p minikube docker-env --shell powershell | Invoke-Expression
```

En esa **misma terminal**, desde la raiz del repositorio:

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

Para comprobar que quedaron donde deben: `minikube image ls | grep jak/`.

## 3. Aplicar los manifiestos, en orden

El orden importa: el namespace tiene que existir antes que todo lo demas, y
MySQL antes que los servicios, porque cada uno espera a que la base acepte
conexiones antes de arrancar.

```bash
kubectl apply -f k8s/base/
kubectl apply -f k8s/mysql/

kubectl apply -f k8s/configuracion/
kubectl apply -f k8s/inventario/
kubectl apply -f k8s/reposicion/
kubectl apply -f k8s/proveedores/
kubectl apply -f k8s/ventas/
kubectl apply -f k8s/balance/
kubectl apply -f k8s/reportes/
kubectl apply -f k8s/gateway/
```

La primera vez MySQL tarda cerca de un minuto en ejecutar `init.sql`.
Mientras tanto los demas pods se quedan en `Init:0/1`, que es lo esperado.

## 4. Comprobar que quedo bien

```bash
kubectl get pods -n jak-inventory
```

Los ocho servicios deben decir `Running`. Si alguno dice `CrashLoopBackOff`
o `Init:0/1` despues de varios minutos:

```bash
kubectl describe pod <nombre-del-pod> -n jak-inventory
kubectl logs <nombre-del-pod> -n jak-inventory
kubectl logs <nombre-del-pod> -c esperar-mysql -n jak-inventory
```

## 5. Entrar al sistema

Solo el Gateway se expone hacia afuera (RNF09):

```bash
minikube service gateway-service -n jak-inventory --url
```

Devuelve una URL como `http://127.0.0.1:52431`. Esa es la que reemplaza a
`http://localhost:8080` en la coleccion de Postman y en el recorrido del
README de la raiz.

Ningun otro servicio debe responder desde afuera. Para comprobar que se
habla con ellos solo por dentro del cluster:

```bash
kubectl run prueba --rm -it --image=busybox:1.36 -n jak-inventory \
  --restart=Never -- wget -qO- http://inventario-service:8000/health
```

## 6. Escalar

A mano:

```bash
kubectl scale deployment inventario-service --replicas=4 -n jak-inventory
kubectl get pods -n jak-inventory -w
```

El escalado automatico (HorizontalPodAutoscaler) esta en `k8s/gateway/`.

## 7. Apagar

```bash
kubectl delete namespace jak-inventory   # borra todo lo del proyecto
minikube stop
```

El volumen de MySQL se borra con el namespace. Para conservar los datos
entre sesiones, basta con `minikube stop` sin borrar el namespace.

## Si vas a agregar un servicio

Copia `k8s/inventario/inventario.yaml` y cambia cinco cosas: el nombre del
servicio, la imagen, `DB_NOMBRE`, el usuario y la clave del Secret, y las
URLs del ConfigMap. Todo lo demas se queda igual.

Tres reglas que no se pueden cambiar, porque si no los servicios dejan de
encontrarse entre si:

- El Service se llama `<servicio>-service` y va en el namespace `jak-inventory`.
- Todos escuchan en el puerto 8000 y son `ClusterIP`, menos el Gateway.
- Las URLs entre servicios tienen la forma `http://<servicio>-service:8000`.

Y un aviso: el Gateway, Proveedores y Reportes leen las variables de la base
en ingles (`DB_PORT`, `DB_NAME`, `DB_USER`, `DB_PASSWORD`). Los otros cinco
las leen en espanol (`DB_PUERTO`, `DB_NOMBRE`, `DB_USUARIO`, `DB_CLAVE`). Si
se copia un manifiesto de un bloque al otro sin cambiarlas, el servicio
arranca y falla al conectarse, sin un error evidente.

Antes de abrir el PR:

```bash
kubectl apply --dry-run=client -f k8s/<servicio>/
```
