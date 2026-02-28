# nestjs-api

API REST construida con NestJS + TypeScript. Incluye autenticación JWT con access/refresh tokens, control de roles, CRUD de productos y sistema de archivos con deduplicación por contenido.

## Stack

| Tecnología | Versión | Uso |
|-----------|---------|-----|
| NestJS | 10 | Framework principal |
| TypeORM | 0.3 | ORM |
| MySQL | — | Base de datos |
| Passport + JWT | — | Autenticación |
| class-validator | — | Validación de DTOs |
| bcrypt | — | Hash de contraseñas |
| multer | — | Upload de archivos |
| Node.js | 20+ | Runtime |

## Requisitos previos

- Node.js v20+
- MySQL corriendo en localhost:3306
- Base de datos `nestjs_api` creada

```sql
CREATE DATABASE nestjs_api;
```

## Instalación

```bash
npm install
```

Copiar el archivo de variables de entorno y completarlo:

```bash
cp .env.example .env
```

Asegurarse de tener los roles base en la DB antes de registrar usuarios. Se puede insertar manualmente o dejar que TypeORM cree la tabla y luego insertar:

```sql
INSERT INTO roles (name) VALUES ('admin'), ('user');
```

## Variables de entorno

```env
PORT=3000
NODE_ENV=development

DB_HOST=localhost
DB_PORT=3306
DB_USERNAME=root
DB_PASSWORD=
DB_DATABASE=nestjs_api

JWT_ACCESS_SECRET=tu_secreto_aqui
JWT_ACCESS_EXPIRATION=15m
JWT_REFRESH_SECRET=tu_secreto_refresh_aqui
JWT_REFRESH_EXPIRATION=7d
```

## Comandos

```bash
npm run start:dev    # desarrollo con hot reload
npm run build        # compilar a /dist
npm run start:prod   # producción (requiere build previo)
npm run lint         # ESLint con autofix
npm run test         # unit tests
npm run test:cov     # cobertura de tests
```

## Estructura del proyecto

```
src/
├── auth/               # Login, registro, refresh, logout
│   ├── strategies/     # jwt.strategy.ts, jwt-refresh.strategy.ts
│   ├── guards/         # jwt-refresh.guard.ts
│   └── dto/            # register.dto.ts, login.dto.ts
├── users/              # CRUD de usuarios
├── products/           # CRUD de productos
├── files/              # Upload/download de archivos
│   └── entities/       # file.entity.ts
├── roles/              # Entidad Role
└── common/
    ├── decorators/     # @CurrentUser(), @Roles()
    ├── guards/         # JwtAuthGuard, RolesGuard
    └── enums/          # Role enum: 'admin' | 'user'
```

## Autenticación

El sistema usa dos tokens JWT:

- **Access token**: corta duración (15 min por defecto), se envía en cada request
- **Refresh token**: larga duración (7 días), solo se usa para renovar el access token

```
Authorization: Bearer <access_token>
```

Al hacer login se reciben ambos tokens. Cuando el access token expira, usar el refresh token para obtener uno nuevo sin volver a hacer login.

El refresh token se guarda **hasheado** con bcrypt en la base de datos. Al hacer logout se elimina de la DB, invalidando la sesión.

## Endpoints

### Auth

| Método | Ruta | Auth | Descripción |
|--------|------|------|-------------|
| POST | `/api/v1/auth/register` | No | Registrar usuario |
| POST | `/api/v1/auth/login` | No | Iniciar sesión |
| POST | `/api/v1/auth/refresh` | Refresh token | Renovar access token |
| POST | `/api/v1/auth/logout` | JWT | Cerrar sesión |

**Registro:**
```json
POST /api/v1/auth/register
{
  "firstName": "Juan",
  "lastName": "Pérez",
  "email": "juan@email.com",
  "password": "miPassword123"
}
```

**Login:**
```json
POST /api/v1/auth/login
{
  "email": "juan@email.com",
  "password": "miPassword123"
}
```
Respuesta:
```json
{
  "accessToken": "eyJhbGci...",
  "refreshToken": "eyJhbGci..."
}
```

**Refresh:**
```json
POST /api/v1/auth/refresh
{
  "refreshToken": "eyJhbGci..."
}
```

---

### Usuarios

| Método | Ruta | Auth | Rol | Descripción |
|--------|------|------|-----|-------------|
| GET | `/api/v1/users` | JWT | ADMIN | Listar todos los usuarios |
| GET | `/api/v1/users/me` | JWT | — | Ver perfil propio |
| PATCH | `/api/v1/users/me` | JWT | — | Editar perfil propio |

---

### Productos

| Método | Ruta | Auth | Rol | Descripción |
|--------|------|------|-----|-------------|
| GET | `/api/v1/products` | No | — | Listar productos activos |
| GET | `/api/v1/products/:id` | No | — | Ver producto |
| POST | `/api/v1/products` | JWT | ADMIN | Crear producto |
| PATCH | `/api/v1/products/:id` | JWT | ADMIN, USER | Editar producto |
| DELETE | `/api/v1/products/:id` | JWT | ADMIN | Desactivar producto (soft delete) |

**Crear producto:**
```json
POST /api/v1/products
{
  "name": "Producto A",
  "description": "Descripción opcional",
  "price": 99.99,
  "stock": 100
}
```

---

### Archivos

| Método | Ruta | Auth | Rol | Descripción |
|--------|------|------|-----|-------------|
| POST | `/api/v1/files/upload` | JWT | ADMIN, USER | Subir archivo |
| GET | `/api/v1/files` | JWT | — | Listar archivos (USER: propios, ADMIN: todos) |
| GET | `/api/v1/files/:id/download` | No | — | Descargar archivo |

**Upload** (form-data):
```
campo: file
valor: [archivo]
```

Tipos permitidos: `image/jpeg`, `image/png`, `image/gif`, `image/webp`, `application/pdf`
Tamaño máximo: 5 MB

**Deduplicación por contenido:** si se sube el mismo archivo dos veces (aunque con diferente nombre), no se guarda un duplicado en disco. El sistema identifica archivos por hash SHA-256. El usuario siempre ve el nombre con el que subió su archivo.

```json
// Respuesta de upload
{
  "id": 2,
  "originalName": "foto-copia.jpg",
  "storedFilename": "uuid-generado.jpg",
  "hash": "e3b0c44298fc1c149af...",
  "mimetype": "image/jpeg",
  "size": 204800,
  "uploadedBy": { "id": 1, "email": "user@email.com" },
  "createdAt": "2026-01-01T00:00:00.000Z"
}
```

Los archivos se guardan físicamente en la carpeta `uploads/` en la raíz del proyecto (no se commitea).

---

## Roles

El sistema tiene dos roles: `admin` y `user`. Los roles se asignan desde la tabla `roles` en la DB. Un usuario puede tener múltiples roles.

| Acción | ADMIN | USER |
|--------|-------|------|
| Ver productos | ✓ | ✓ |
| Crear/eliminar productos | ✓ | ✗ |
| Editar productos | ✓ | ✓ |
| Ver todos los usuarios | ✓ | ✗ |
| Subir archivos | ✓ | ✓ |
| Ver todos los archivos | ✓ | ✗ (solo los propios) |

## Notas de desarrollo

- `synchronize: true` en desarrollo — TypeORM crea/altera las tablas automáticamente al arrancar
- `synchronize: false` en producción — los cambios de schema deben hacerse manualmente con migraciones
- La validación global usa `whitelist: true` + `forbidNonWhitelisted: true` — campos no declarados en el DTO son rechazados con 400
- `ClassSerializerInterceptor` global respeta `@Exclude()` en entidades — los campos como `password` y `refreshToken` nunca se exponen en las respuestas
- Prefijo global: `api/v1`
