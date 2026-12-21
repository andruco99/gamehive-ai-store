<div align="center">

<img src="image/logo.png" alt="Logotipo de CommerceFlow" width="72" height="72">

# CommerceFlow

**Tienda de tecnología premium con Vue 3 + Vite, backend Node.js y OLLAMA ANDRÉS local con Ollama.**

[![Versión](https://img.shields.io/badge/versi%C3%B3n-1.0.0-6c63ff?style=for-the-badge)](CHANGELOG.md)
[![Vue](https://img.shields.io/badge/Vue_3-4FC08D?style=for-the-badge&logo=vue.js&logoColor=white)](https://vuejs.org/)
[![Vite](https://img.shields.io/badge/Vite_6-646CFF?style=for-the-badge&logo=vite&logoColor=white)](https://vite.dev/)
[![Node.js](https://img.shields.io/badge/Node.js-339933?style=for-the-badge&logo=node.js&logoColor=white)](https://nodejs.org/)
[![Ollama](https://img.shields.io/badge/Ollama-qwen2.5--3b-000000?style=for-the-badge)](https://ollama.com/)
[![Licencia](https://img.shields.io/badge/Licencia-MIT-green?style=for-the-badge)](#licencia)

[Documentación](docs/) · [Hoja de ruta](ROADMAP.md) · [Cambios](CHANGELOG.md)

</div>

---

## Descripción general

**CommerceFlow** es una tienda en línea de tecnología de consumo premium. La interfaz fue migrada a **Vue 3 + Vite** usando **Composition API**, **Pinia** y **Vue Router**, conservando el diseño gaming original, los selectores y la lógica de negocio de los gestores clásicos.

El proyecto mantiene **Node.js** como backend para:

- Servir la aplicación Vue compilada (`dist/`) y los archivos legacy necesarios para pruebas.
- Exponer la API de **OLLAMA ANDRÉS** con catálogo real, streaming NDJSON, caché, cola de concurrencia y manejo de errores.
- Conectar con **Ollama** local usando el modelo **`ollama-andres:latest`**.

> Las páginas HTML clásicas de la raíz y los módulos `src/js/*.js` se conservan para compatibilidad y para la suite de pruebas `tests/index.html`. El servidor entrega la SPA Vue en rutas como `/`, `/catalog.html`, `/product.html`, `/cart.html`, `/checkout.html`, `/auth.html` y `/dashboard.html`.

---

## Funcionalidades

### Tienda Vue 3

- **Catálogo real de 120 productos** en 5 categorías: Audio, Teléfonos, Tecnología vestible, Portátiles y Accesorios.
- Búsqueda, filtros por categoría, marca, precio, calificación y stock, con 4 modos de ordenamiento y paginación de 12 productos.
- **Carrito y lista de deseos** persistentes en `localStorage`, con contadores en la barra de navegación.
- **Cupones**: `SAVE10` (10 % del subtotal) y `WELCOME5` ($5 de descuento).
- **Checkout en 3 pasos**: envío, pago y revisión, con direcciones guardadas, envío estándar/exprés, resumen de precios y confirmación de pedido.
- **Autenticación local**: inicio de sesión, registro, cierre de sesión y recuperación simulada de contraseña.
- **Panel de usuario**: perfil, historial de pedidos, direcciones guardadas y lista de deseos.
- Diseño gaming original, componentes reutilizables (`ProductCard`, `RatingStars`, `EmptyState`, `ProductGridSkeleton`, `AppNavbar`, `AppFooter`, `GamingAiChat`) y diseño responsive.

### OLLAMA ANDRÉS

- Resuelve consultas de catálogo, precios, stock, comparaciones y recomendaciones por presupuesto, marca o categoría de forma **determinista e inmediata** usando el catálogo real. **No inventa productos ni precios.**
- Mantiene contexto conversacional para preguntas de seguimiento (por ejemplo, cambiar el presupuesto o la categoría).
- Usa **Ollama** (`ollama-andres:latest`) para preguntas generales y abiertas, con **streaming NDJSON**.
- Incluye caché de respuestas, deduplicación de solicitudes, cola de concurrencia, timeouts, cancelación y mensajes de error claros.
- Widget Vue reutilizable con historial en `localStorage` (`cf_gaming_ai_history`), sugerencias, estados de carga, reintento y tarjetas de producto enlazadas.

---

## Estructura del proyecto

```text
E-Commerce-Website-main/
├── server.js                  # Servidor Node.js: API, Ollama y entrega de dist/ + legacy
├── server/
│   ├── catalog-engine.js      # Motor de catálogo, intención, filtros y respuestas reales
│   └── ollama-client.js       # Cliente Ollama: cola, caché, streaming y timeouts
├── src/
│   ├── index.html             # Entrada de Vite
│   ├── main.js                # Arranque de Vue, Pinia y Vue Router
│   ├── App.vue                # Shell: navbar, router-view, footer y OLLAMA ANDRÉS
│   ├── legacy.js              # Carga los gestores clásicos reutilizados
│   ├── router/index.js        # Rutas SPA y alias de las páginas clásicas
│   ├── stores/                # Pinia: catalog, cart, wishlist, auth, checkout
│   ├── components/            # Componentes Vue reutilizables
│   ├── views/                 # Home, Catalog, Product, Cart, Checkout, Auth, Dashboard
│   ├── css/style.css          # Diseño gaming original + estilos Vue/OLLAMA ANDRÉS
│   └── js/                    # Módulos clásicos: products, cart, auth, checkout, etc.
├── tests/index.html           # Suite de pruebas en navegador (8 comprobaciones)
├── public/image/logo.png      # Recursos públicos de Vite
├── image/logo.png             # Logotipo para páginas legacy y README
├── vite.config.mjs            # Configuración Vite: proxy /api y salida dist/
├── package.json
├── index.html, catalog.html, product.html, cart.html, checkout.html, auth.html, dashboard.html
├── docs/, assets/, mock-data/
└── README.md
```

---

## Requisitos

- **Node.js 20 o superior** y `npm`.
- **Ollama** instalado y en ejecución para las respuestas generales de OLLAMA ANDRÉS.
- Modelo local **`ollama-andres:latest`**.
- Un navegador moderno.

Verifica Ollama y descarga el modelo si aún no lo tienes:

```bash
ollama serve
ollama pull ollama-andres:latest
ollama list
```

> El proyecto usa `ollama-andres:latest` como modelo por defecto (desarrollado sobre qwen2.5:3b). Las variables de entorno opcionales `HOST`, `PORT`, `OLLAMA_URL`, `OLLAMA_TIMEOUT_MS` y `OLLAMA_MAX_CONCURRENT` permiten ajustar la ejecución local sin cambiar el modelo.

---

## Instalación y ejecución

### 1. Instalar dependencias

```bash
npm install
```

### 2. Producción (recomendado)

Compila la aplicación Vue y levanta el servidor Node.js:

```bash
npm run build
npm start
```

Abre **[http://127.0.0.1:8080](http://127.0.0.1:8080)**.

El servidor sirve `dist/` en las rutas de la SPA, entrega `tests/index.html` y los módulos clásicos, y expone `/api/*`.

### 3. Desarrollo

Ejecuta el backend y Vite en dos terminales:

```bash
# Terminal 1: backend Node.js + Ollama en el puerto 8080
npm run dev:api

# Terminal 2: servidor de desarrollo Vite con proxy /api
npm run dev
```

Abre **[http://127.0.0.1:5173](http://127.0.0.1:5173)**.

Vite sirve la entrada `src/index.html`, recarga en caliente los componentes Vue y reenvía las peticiones `/api` a `http://127.0.0.1:8080` (puedes cambiarlo con `VITE_API_TARGET`).

### Scripts disponibles

| Comando | Descripción |
|---------|-------------|
| `npm start` | Inicia el servidor Node.js en el puerto 8080 (sirve `dist/` y API). |
| `npm run dev:api` | Inicia solo el backend Node.js. |
| `npm run dev` | Inicia Vite en desarrollo con proxy a `/api`. |
| `npm run build` | Compila la SPA Vue en `dist/`. |
| `npm run preview` | Sirve la compilación con Vite y proxy a `/api`. |

---

## OLLAMA ANDRÉS: API y verificación

Endpoints del backend:

| Método | Ruta | Descripción |
|--------|------|-------------|
| `GET` | `/api/health` | Estado del servidor, Ollama, modelo y cola. |
| `GET` | `/api/catalog` | Catálogo real de respaldo (120 productos). |
| `POST` | `/api/chat` | Chat de OLLAMA ANDRÉS. Acepta `{ message, history, products, stream }`. |

- Las consultas de tienda devuelven `application/json` con `reply`, `products`, `engine: "catalog"` y tiempos.
- Las preguntas generales con `stream: true` devuelven `application/x-ndjson` con líneas `meta`, `token`, `done` o `error`.

Comprobaciones rápidas con el servidor iniciado:

```bash
curl http://127.0.0.1:8080/api/health

curl -X POST http://127.0.0.1:8080/api/chat \
  -H 'Content-Type: application/json' \
  -d '{"message":"Recomiéndame periféricos por menos de $150","history":[]}'

curl -N -X POST http://127.0.0.1:8080/api/chat \
  -H 'Content-Type: application/json' \
  -H 'Accept: application/x-ndjson' \
  -d '{"message":"Explícame qué es la fotosíntesis en dos frases.","history":[],"stream":true}'
```

---

## Credenciales de prueba

| Campo | Valor |
|-------|-------|
| Correo electrónico | `tester@example.com` |
| Contraseña | `password123` |

También puedes crear una cuenta nueva desde la página de autenticación.

---

## Cupones promocionales

| Código | Descuento |
|--------|-----------|
| `SAVE10` | 10 % de descuento sobre el subtotal. |
| `WELCOME5` | $5.00 de descuento. |

Los cupones se aplican en el carrito y se conservan al pasar al checkout mediante `sessionStorage` (`cf_active_promo`). El envío estándar es gratis en pedidos superiores a $150; el exprés cuesta $25; el impuesto es del 10 %.

---

## Pruebas

### Suite clásica en navegador

Con el servidor en ejecución, abre:

```text
http://127.0.0.1:8080/tests/index.html
```

La suite cubre 8 comprobaciones de `ProductEngine`, `CartManager`, cupones, stock, `WishlistManager` y `AuthManager`. Resultado esperado: **8 aprobadas / 0 fallidas**.

### Verificación de la compilación Vue

```bash
npm run build
```

Debe finalizar sin errores y generar `dist/index.html` y los recursos en `dist/assets/`.

### Verificación funcional recomendada

1. Catálogo: búsqueda, filtros, ordenamiento y paginación.
2. Producto: galería, colores, cantidad, stock, reseñas, relacionados y lista de deseos.
3. Carrito: cantidades, cupones `SAVE10`/`WELCOME5` y totales.
4. Checkout: guardas de sesión/carrito, dirección, envío exprés, pago, confirmación y pedido en el panel.
5. Autenticación: login de prueba, registro, cierre de sesión y redirecciones.
6. Panel: perfil, pedidos, direcciones y lista de deseos.
7. OLLAMA ANDRÉS: consulta de catálogo, recomendación con productos reales, pregunta general con streaming y persistencia del historial.
8. Responsive en escritorio y móvil.

---

## Compatibilidad legacy

- Los gestores clásicos (`src/js/products.js`, `ui.js`, `cart.js`, `wishlist.js`, `auth.js`, `checkout.js`) siguen siendo la fuente de verdad de la lógica de negocio; los stores de Pinia los envuelven para evitar duplicar reglas.
- Las claves de almacenamiento se mantienen: `cf_cart`, `cf_wishlist`, `cf_user`, `cf_registered_users`, `cf_orders` en `localStorage`; `cf_active_promo` y `cf_latest_order` en `sessionStorage`; `cf_gaming_ai_history` para el chat.
- Las páginas HTML originales de la raíz se conservan y pueden abrirse directamente sin servidor. Con `npm start`, las rutas `.html` equivalentes muestran la SPA Vue.
- El servidor no expone `server.js`, `server/`, `package.json`, `node_modules/` ni archivos de configuración.

---

## Licencia

Distribuido bajo la **Licencia MIT**.

---

<div align="center">

**Creado con ❤️ por [Self-Lakshh](https://github.com/Self-Lakshh)**

⭐ **¡Dale una estrella a este repositorio si te resultó útil!**

</div>
