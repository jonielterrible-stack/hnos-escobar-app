# Espectáculos Hnos Escobar – app web (100 % gratis, sin servidor)

Web estática (HTML + CSS + JavaScript). No necesita Python, LibreOffice ni tu PC encendido:
- **Datos**: Firebase Firestore (plan Spark, gratis) con acceso por email y contraseña.
- **Archivos**: el Word y el Excel se rellenan en el navegador sobre tus plantillas originales; los PDF se dibujan en el navegador.
- **Alojamiento**: Netlify (gratis) o GitHub Pages.
- Funciona igual en móvil y PC, y se puede instalar como app (icono de la mano).

> Mientras `js/firebase-config.js` esté en `null`, la app arranca en **MODO PRUEBA**: todo funciona, pero los datos solo quedan en ese navegador.

---
## PARTE 1 · Crear tu cuenta y proyecto en Firebase (≈ 10 min, sin tarjeta)

1. Entra en **https://console.firebase.google.com** con tu cuenta de Google.
2. **Crear un proyecto** → nombre `hnos-escobar` → Continuar → desactiva Google Analytics → **Crear proyecto**.
3. **Registrar la app web**: en la pantalla del proyecto pulsa el icono **`</>` (Web)** → apodo `app` → **no** marques Firebase Hosting → *Registrar app*.
   Te muestra un bloque `const firebaseConfig = { apiKey: "...", ... }`. **Cópialo**.
4. Abre `js/firebase-config.js` de esta carpeta y sustituye `window.FIREBASE_CONFIG = null;` por:
   ```js
   window.FIREBASE_CONFIG = {  /* pega aquí lo que copiaste (solo lo de dentro de las llaves) */ };
   ```
   (La apiKey de Firebase no es una contraseña: la seguridad la dan las reglas del paso 7.)
5. **Authentication** (menú izquierdo → *Compilación*) → *Comenzar* → pestaña *Método de acceso* → **Correo electrónico/contraseña** → Habilitar → Guardar.
6. En Authentication → pestaña **Usuarios** → *Agregar usuario*: tu email y una contraseña larga. Después **copia el "UID de usuario"** de esa fila.
   (Opcional: Authentication → Configuración → *Acciones del usuario* → desmarca "Habilitar creación (registro)".)
7. **Firestore Database** → *Crear base de datos* → ubicación **eur3 (Europa)** (no se puede cambiar después) → modo **Producción** → Crear.
   Luego pestaña **Reglas**: borra lo que hay, pega el contenido de `firestore.rules` **cambiando `TU_UID_AQUI` por tu UID** → **Publicar**.
   Con esto, solo tu usuario puede leer o escribir.

## PARTE 2 · Subir la carpeta a Netlify (≈ 5 min)

1. Entra en **https://app.netlify.com** y crea una cuenta gratuita (puedes usar tu email o Google).
2. *Add new site* → **Deploy manually** (o "Drag and drop") → **arrastra la carpeta entera** `hnos-escobar-web` (la que tiene `index.html`).
3. En unos segundos te da una dirección tipo `https://nombre-raro.netlify.app`. En *Site configuration → Change site name* puedes cambiarla.
4. Ábrela en el móvil y en el PC: te pedirá email y contraseña (los del paso 6).
5. **Instalar como app**: en Chrome del móvil → menú ⋮ → *Instalar aplicación* / *Añadir a pantalla de inicio*.
6. Cuando cambies algo (por ejemplo la configuración), vuelve a arrastrar la carpeta a *Deploys* del mismo sitio.

Alternativa: **GitHub Pages** (repositorio público; tus plantillas quedarían visibles, los datos no, porque están en Firebase).

## Primer uso
- **Ajustes**: revisa tus cuentas bancarias (hay una de ejemplo con el IBAN de tu factura) y los valores por defecto.
- **Tarifas**: cambia los servicios de ejemplo por los tuyos.
- Si tienes que poner a 100 tu % de participación, o cambiar IVA/IRPF, es en Ajustes.

## Copias de seguridad
Ajustes → **Exportar todo (.zip)** o **.json**, e **Importar** para restaurar (combinar o reemplazar). Hazlo cada semana y guárdalo en Drive o en tu PC.
También sirve para pasar de modo prueba a Firebase: exporta en modo prueba, conecta Firebase e importa.

## Límites del plan gratuito (Spark) – comprobados en la página de precios de Firebase
- Firestore: 1 GiB de datos, 50.000 lecturas/día, 20.000 escrituras/día, sin tarjeta. Para tu uso sobra con mucho margen.
- **Cloud Storage no está incluido** en Spark: por eso los justificantes se guardan como fotos reducidas (~300 KB) dentro de Firestore. Solo imágenes (no PDF).
- Los archivos de contratos y facturas NO se guardan: se regeneran en el momento desde los datos (Historial → Word/Excel/PDF).

## Qué es exactamente cada cosa
- `assets/templates/`: tus plantillas Word y Excel originales (nunca se modifican; cada descarga es una copia).
- Word y Excel: mismo motor que validamos (resultado idéntico byte a byte al de la versión Python).
- PDF: se dibujan con la geometría medida sobre tus documentos (logos, cajas, cláusulas). Tipografía estándar por defecto; en Ajustes hay una opción **Carlito** (más parecida a Calibri, experimental, necesita internet).

## Estructura
`index.html` · `css/` · `js/` (app, db, docx, xlsx, pdf, contab) · `js/vendor/` (JSZip, pdf-lib) · `assets/` · `icons/` · `sw.js` · `manifest.webmanifest` · `firestore.rules` · `netlify.toml`
