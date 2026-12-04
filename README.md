# MYS · Control de Inventarios

Aplicación PWA para administrar productos, existencias, movimientos, códigos de barras y un catálogo de clientes. Los registros privados se guardan en Cloudflare D1 y cada operación de inventario pasa por Pages Functions con comprobación de sesión y permisos en el servidor.

## Roles

- **Administrador:** gestiona productos y usuarios, registra entradas y ajustes, y consulta el kardex y los costos.
- **Cajero:** consulta existencias y registra salidas. El servidor rechaza las altas de productos, entradas, ajustes, bajas, costos y kardex.
- **Visitante:** solo puede consultar el catálogo público. La API no devuelve costo, ubicación, mínimo de stock, historial ni cantidades exactas.

El sitio necesita conexión para consultar y guardar datos. El navegador no conserva una copia de inventario que pueda saltarse el control de acceso.

## Desarrollo y simulación local

```powershell
npm install
npm run build
npx wrangler d1 migrations apply mys-inventory --local
npm run dev:pages -- --binding SESSION_SECRET=local-only-session-secret-change-before-deploy-123456 --binding INITIAL_SETUP_TOKEN=local-only-setup-token
```

Abre la URL local que indique Wrangler. La primera vez, usa `local-only-setup-token` en el formulario de configuración para crear una cuenta administradora. Las contraseñas deben tener al menos 12 caracteres. El D1 local se guarda en `.wrangler/state` y no comparte datos con producción.

Para una presentación local, puedes cargar los ocho productos de muestra con sus fotos originales con `npx wrangler d1 execute mys-inventory --local --file scripts/presentacion.sql`. Las fotos se sirven desde el proyecto. Este archivo se ejecuta por separado de las migraciones y conserva los productos que ya tienen el mismo código.

## Excel, sincronización y respaldos

- En **Kardex / Movimientos → Descargar Excel** se genera un libro `.xlsx` con los movimientos del filtro actual.
- En **Artículos / Catálogo**, el administrador puede descargar el inventario o importar desde la plantilla. La vista previa indica el número de fila de cada error. Cada archivo admite hasta 20 productos nuevos. El sistema guarda toda la carga cuando es válida y registra el stock inicial en el Kardex.
- Las ventas y las ediciones guardan sus cambios en D1. Las sesiones abiertas comprueban las actualizaciones aproximadamente cada tres segundos. El catálogo recibe solo la disponibilidad pública.
- El administrador puede usar **Descargar respaldo** en el menú de su cuenta. El JSON contiene productos, fotos tomadas o subidas e historial completo de movimientos. Las fotos enlazadas se conservan como referencias.
- En navegadores compatibles, **Elegir carpeta de respaldo** actualiza `Respaldo_MYS_ultimo.json` mientras la sesión administrativa permanece abierta y el navegador tiene permiso de escritura. El permiso se solicita al elegir la carpeta. Para conservar copias con fecha, usa también la descarga manual. El JSON es un respaldo de inventario. La restauración de la base completa se gestiona por separado en D1.

### Recuperar una copia de inventario

Con Node 24, usa una copia del JSON y un destino nuevo fuera del repositorio:

```powershell
node scripts/restaurar-respaldo.mjs C:\Respaldos\Respaldo_MYS_ultimo.json C:\Respaldos\recuperacion-nueva.sqlite
```

La herramienta reconstruye productos y movimientos en un archivo SQLite nuevo y comprueba su integridad. Las fotos cargadas se conservan dentro de cada producto. Las fotos enlazadas siguen dependiendo de su origen. Las cuentas y contraseñas se gestionan aparte. Para recuperar **la base de producción completa**, Cloudflare D1 ofrece Time Travel. Verifica primero en una copia el alcance de la incidencia y confirma el destino antes de aplicar una recuperación de producción.

### Dónde se guarda cada cosa

| Lugar | Contenido |
| --- | --- |
| GitHub | Código, migraciones y fotos de demostración. Mantén los respaldos, credenciales, Excel con datos reales y archivos de la base fuera del repositorio. |
| Cloudflare Workers | La web publicada y la API que procesa las operaciones. |
| Cloudflare D1 | Productos, existencias, movimientos, cuentas y fotos comprimidas subidas o tomadas desde la aplicación. Las fotos adjuntas se almacenan en el registro del producto. |
| PC o iCloud Drive | Copias JSON de inventario y descargas Excel. En un navegador compatible puedes elegir una carpeta de iCloud Drive ya sincronizada en Windows. Comprueba en iCloud que el archivo se haya sincronizado. |

Usa bases D1 separadas para pruebas y producción. Para copias completas con retención adicional a Time Travel, Cloudflare permite exportar D1 a un bucket privado R2. Esa configuración pertenece al entorno de producción.

## Guía rápida para el dueño y el cajero

- **Dueño.** En **Artículos / Catálogo** registra un producto, sube una foto y guarda. Para cargar una lista, abre **Importar Excel**, descarga la plantilla y revisa la vista previa. En la misma pantalla puedes imprimir la etiqueta del producto.
- **Cajero.** Pulsa **Escanear**, apunta al código, revisa el producto y la cantidad y registra la salida. Si aparece un movimiento pendiente, mantén abierta la pestaña y pulsa **Reintentar confirmación** al volver la conexión. Verifica la confirmación y el saldo antes de repetir una venta.
- **Control diario.** El dueño revisa el **Kardex**, descarga el Excel cuando corresponda y comprueba la fecha de la última copia en la carpeta elegida.

Para la prueba presencial, usen un artículo de prueba con tres unidades, una cámara y su impresora. El dueño registra el artículo y pega la etiqueta. El cajero escanea y vende una unidad. Ambos deben ver dos unidades. Luego prueben el aviso al intentar retirar más existencias y comprueben el movimiento con el usuario del cajero en el Kardex.

## Comprobación de permisos en local

Usa un estado nuevo de Wrangler para que el ensayo conserve los datos de tu base local habitual. En una consola, migra y levanta el servidor de prueba:

```powershell
npx wrangler d1 migrations apply mys-inventory --local --persist-to .wrangler/ensayo-nuevo
npm run dev:pages -- --ip 127.0.0.1 --port 4173 --persist-to .wrangler/ensayo-nuevo --binding SESSION_SECRET=local-only-session-secret-change-before-deploy-123456 --binding INITIAL_SETUP_TOKEN=local-only-setup-token
```

En otra consola, ejecuta `node scripts/security-smoke.mjs` antes de crear cuentas. La prueba agrega usuarios y movimientos de ejemplo solo en ese estado local. Para repetirla, elige otra carpeta nueva en ambos comandos.

## Despliegue en Cloudflare Workers

1. Crea la base de datos D1:

   ```powershell
   npx wrangler d1 create mys-inventory
   ```

   Si cambias de base, actualiza el `database_id` en `wrangler.toml` y en `wrangler.pages.toml`, que se usa en la simulación local.

2. Aplica el esquema en producción:

   ```powershell
   npx wrangler d1 migrations apply mys-inventory --remote
   ```

3. Conecta el repositorio al Worker `mys-proyect` con `npm run build` como comando de compilación y `npx wrangler deploy` como comando de despliegue. El archivo `wrangler.toml` enlaza la base D1 y sirve los archivos de `dist`.

   Configura `VITE_WHATSAPP_NUMBER` como variable de compilación si se usará el botón de contacto. Escribe el número comercial en formato internacional, con solo dígitos. Confirma el destinatario abriendo el enlace del catálogo.

4. El alta inicial necesita un código de un solo uso. Un despliegue nuevo puede usar un SHA-256 en base64url de un código aleatorio en `INITIAL_SETUP_TOKEN_HASH`. Guarda el código original en un lugar privado. También puedes configurar el código como secreto en Cloudflare:

   ```powershell
   npx wrangler secret put SESSION_SECRET
   npx wrangler secret put INITIAL_SETUP_TOKEN
   ```

   `SESSION_SECRET` es opcional para instalaciones nuevas. Si se omite, el servidor genera una clave aleatoria al completar el alta inicial y la guarda en D1. Si configuras tu propia clave, usa al menos 32 caracteres aleatorios.

5. Abre la URL HTTPS del sitio, completa la configuración inicial y crea una cuenta administradora con una contraseña larga. Si configuraste `INITIAL_SETUP_TOKEN` como secreto, elimínalo después del alta:

   ```powershell
   npx wrangler secret delete INITIAL_SETUP_TOKEN
   ```

   Desde **Usuarios**, crea cuentas personales para el equipo. Mantén al menos dos administradores activos para evitar perder la gestión si una cuenta se desactiva.

Cloudflare aplica `public/_headers` a los archivos estáticos. El servidor añade encabezados a las respuestas de la API y requiere la base D1 para autenticar usuarios. El respaldo JSON de inventario contiene productos y movimientos. Las copias completas de D1 también pueden contener datos de autenticación y se guardan en un destino privado.

## Qué protege y qué no

Las sesiones se firman en el servidor y se guardan en una cookie `HttpOnly`, `SameSite=Strict` y `Secure` en HTTPS. Las contraseñas se procesan en Pages Functions con PBKDF2 y sal aleatoria. El backend limita intentos de acceso por IP, valida el origen de cambios y revisa los permisos en cada petición.

El JavaScript que ejecuta un navegador siempre puede inspeccionarse. La compilación no genera mapas de fuente y minimiza el código, pero eso no oculta la aplicación. No se incluyen contraseñas, hashes, inventario ni secretos en los archivos públicos; los datos privados permanecen en D1 y solo se entregan tras autorizar la petición.

La versión anterior guardaba inventario en el almacenamiento local de cada navegador. Esta configuración nueva empieza con una base D1 vacía y **no importa automáticamente esos datos**. Conserva cualquier inventario local antes del cambio y cárgalo de nuevo desde una sesión administradora.
