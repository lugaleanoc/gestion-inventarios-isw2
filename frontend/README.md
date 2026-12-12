# Interfaz de JAK Inventory

React + Vite. Habla únicamente con el API Gateway, siempre por rutas relativas (`/api/...`).

## Desarrollo

Requiere el sistema levantado (`docker compose up -d` en la raíz del repositorio) y Node 18 o superior.

```bash
cd frontend
npm install
npm run dev
```

Abre http://localhost:5173. El servidor de desarrollo reenvía `/api` y `/health` al Gateway
(`http://localhost:8080` por defecto; se cambia con la variable `GATEWAY_URL`).

## Estructura

```
src/api.js          única puerta hacia el Gateway: token, errores y sesión
src/App.jsx         menú y control de sesión
src/pantallas/      una pantalla por archivo
src/componentes/    piezas reutilizables
```
