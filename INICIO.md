# ZARIA · Recuerdos digitales

Proyecto independiente para crear páginas de recuerdos con canción, fotos, videos, dedicatoria y QR.

## Qué incluye
- Interfaz adaptable a celular y computadora.
- Formulario para crear recuerdos.
- Enlaces de YouTube y Spotify (reproductor integrado cuando el enlace es compatible).
- Carga de hasta 12 fotos (8 MB c/u) y 2 videos (40 MB c/u).
- Página pública de solo lectura.
- QR descargable.
- Enlace privado de edición con token.
- Supabase Edge Function para mantener la tabla y el bucket privados.

## Importante
Este paquete es el proyecto inicial funcional, pero requiere conectar una cuenta de Supabase y publicar la Edge Function antes de crear recuerdos en internet. No hay credenciales incluidas. El enlace privado permite que ZARIA o el cliente editen el contenido del recuerdo. Todavía no incluye un panel con listado global de pedidos; conserva los enlaces de edición de cada pedido.

## 1. Crear proyecto Supabase
1. Entra a https://supabase.com/dashboard y crea un proyecto.
2. Abre SQL Editor.
3. Copia y ejecuta `supabase/schema.sql`.
4. Ve a Project Settings > API y copia Project URL y anon/public key.
5. En `index.html`, reemplaza:
   - `PEGA_AQUI_TU_PROJECT_URL`
   - `PEGA_AQUI_TU_ANON_PUBLIC_KEY`

La clave anon/public se puede usar en el navegador porque la tabla no tiene políticas públicas y las operaciones sensibles pasan por Edge Function. Nunca pegues la `service_role` en index.html.

## 2. Publicar Edge Function
Necesitas instalar Supabase CLI en una computadora y autenticarte:
```bash
supabase login
supabase link --project-ref TU_PROJECT_REF
supabase secrets set SUPABASE_SERVICE_ROLE_KEY=TU_SERVICE_ROLE_KEY
supabase functions deploy recuerdos
```
La URL de la función será:
`https://TU_PROJECT_REF.supabase.co/functions/v1/recuerdos`

Supabase proporciona `SUPABASE_URL` automáticamente en Edge Functions. La clave service role se configura como secreto del proyecto, nunca en GitHub.

## 3. Publicar en GitHub Pages
1. Sube `index.html` al repositorio nuevo de GitHub.
2. Ve a Settings > Pages.
3. En Build and deployment selecciona Deploy from a branch.
4. Selecciona `main` y `/root`.
5. Guarda y espera la publicación.

El QR utiliza automáticamente la dirección actual de la página, por lo que funciona con una URL de GitHub Pages y con un dominio propio.

## 4. Pruebas
- Prueba primero con una canción de YouTube.
- Prueba con un enlace de Spotify.
- Sube una foto pequeña y un video MP4 corto.
- Crea el QR y escanéalo desde otro teléfono.
- Guarda el enlace de edición en un lugar seguro.

## Limitaciones de esta primera versión
- El formulario crea y publica recuerdos nuevos.
- La edición posterior funciona mediante el enlace privado: permite actualizar textos y canción, y añadir más fotos/videos. Esta primera versión añade archivos nuevos; no incluye todavía una herramienta para retirar archivos individuales.
- No incluye todavía un panel de administración con listado de todos los pedidos.
- Los archivos privados se muestran mediante enlaces firmados que caducan en una hora. La página renueva esos enlaces al cargar; si alguien deja la página abierta durante mucho tiempo, debe recargarla.
- Los límites de almacenamiento y transferencia dependen del plan de Supabase.
- YouTube/Spotify dependen de las restricciones de sus plataformas y de la disponibilidad de inserción.

## Privacidad
El QR es público: cualquiera que lo escanee puede ver el recuerdo. No incluyas contenido sensible. El enlace privado de edición es secreto y no debe compartirse junto al QR.
