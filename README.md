# Modalica Web (`modalica.pe` & `app.modalica.pe`)

Aplicación Next.js (`output: 'standalone'`) que combina:
- **Landing pública (`modalica.pe`)**: diseño blanco minimalista, título y subtítulo centrados, video vertical 9:16 en autoplay/bucle sin controles nativos y botón inferior hacia WhatsApp.
- **Acortador dinámico (`modalica.pe/[slug]`)**: redirecciones temporales `307` (preconfigurado `/grupo`).
- **Panel administrativo (`app.modalica.pe`)**: login protegido por variables de entorno + cookie HMAC-SHA256, edición de landing, gestión de enlaces cortos y subida directa de videos MP4 a **Cloudflare R2** bajo el prefijo aislado `modalica/web/`.

## Desarrollo en local

1. Copia `.env.example` a `.env.local` y completa tus credenciales:
   ```bash
   cp .env.example .env.local
   ```
2. Inicia el servidor de desarrollo:
   ```bash
   npm run dev
   ```
3. Rutas en local (`localhost:3000`):
   - Landing: `http://localhost:3000`
   - Acortador de prueba: `http://localhost:3000/grupo`
   - Login / Panel admin: `http://localhost:3000/login` y `http://localhost:3000/admin`
   - También puedes probar el ruteo por subdominio en `http://app.localhost:3000`.

> Si todavía no configuras las variables `R2_*`, el proyecto guarda temporalmente los cambios en `data/config.local.json` para que puedas probar la landing y el acortador en local.

## Opcional: generar hash `scrypt` para `ADMIN_PASSWORD_HASH`

Si prefieres no poner tu contraseña en texto plano dentro de Portainer / `.env`:
```bash
node -e "const c=require('crypto');const s=c.randomBytes(16).toString('hex');const h=c.scryptSync('TU_CLAVE_AQUI',s,64).toString('hex');console.log('scrypt$'+s+'$'+h)"
```

## Configuración CORS en Cloudflare R2 (bucket `modalica`)

Para subir videos directamente desde el navegador hacia R2 usando *Presigned URLs*, agrega esta regla CORS en tu bucket `modalica` (Cloudflare Dashboard > R2 > `modalica` > Settings > CORS Policy):

```json
[
  {
    "AllowedOrigins": [
      "https://app.modalica.pe",
      "http://localhost:3000",
      "http://app.localhost:3000"
    ],
    "AllowedMethods": ["PUT", "GET", "HEAD"],
    "AllowedHeaders": ["content-type"],
    "ExposeHeaders": ["ETag"],
    "MaxAgeSeconds": 3600
  }
]
```

## Despliegue con GitHub Actions, Portainer y Traefik

1. Al hacer `push` a `main`, `.github/workflows/docker.yml` construye la imagen con Buildx y la publica en `ghcr.io/<tu-usuario>/modalica-web:latest`.
2. En Portainer, ajusta `docker-compose.yml` con el nombre de tu red externa y `certresolver` de Traefik, y define las variables de entorno del stack.
