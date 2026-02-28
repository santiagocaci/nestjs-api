# CLAUDE.md — nestjs-api

## Descripción
API REST construida con NestJS + TypeScript. Incluye autenticación JWT con access/refresh tokens, control de roles y CRUD de productos.

## Stack
- **Framework:** NestJS 10
- **ORM:** TypeORM 0.3
- **Base de datos:** MySQL (localhost:3306, DB: `nestjs_api`, user: `root`, sin contraseña)
- **Auth:** JWT (access token 15m + refresh token 7d) via `@nestjs/jwt` + `passport-jwt`
- **Validación:** `class-validator` + `class-transformer`
- **Passwords:** `bcrypt` (10 salt rounds)
- **Runtime:** Node.js v20+

## Comandos frecuentes
```bash
npm run start:dev   # desarrollo con watch
npm run build       # compilar
npm run start:prod  # producción
npm run test        # unit tests
npm run lint        # eslint + fix
```

## Estructura de módulos
```
src/
├── auth/           # Login, registro, refresh, logout
│   ├── strategies/ # jwt.strategy.ts, jwt-refresh.strategy.ts
│   ├── guards/     # jwt-refresh.guard.ts
│   └── dto/        # register.dto.ts, login.dto.ts
├── users/          # CRUD de usuarios (solo propio perfil + ADMIN)
├── products/       # CRUD de productos (lectura pública, escritura ADMIN)
├── roles/          # Entidad Role (sin controller propio)
└── common/
    ├── decorators/ # @CurrentUser(), @Roles()
    ├── guards/     # JwtAuthGuard, RolesGuard
    └── enums/      # Role enum: 'admin' | 'user'
```

## Entidades y relaciones
- **User** — email (unique), firstName, lastName, password (@Exclude), refreshToken (@Exclude), isActive, roles (ManyToMany eager), products (OneToMany)
- **Role** — name (unique: 'admin' | 'user'), users (ManyToMany)
- **Product** — name, description, price (decimal 10,2), stock, isActive, createdBy (ManyToOne → User)
- **Tabla intermedia:** `user_roles`

## Autenticación
- Access token: `Authorization: Bearer <token>` (15 min)
- Refresh token: enviado en body/header para `POST /api/v1/auth/refresh`
- El refresh token se guarda **hasheado** con bcrypt en `users.refreshToken`
- Logout limpia el `refreshToken` a null en la DB
- JWT strategy valida que el usuario exista y `isActive: true`

## Endpoints
| Método | Ruta | Auth | Rol |
|--------|------|------|-----|
| POST | /api/v1/auth/register | No | — |
| POST | /api/v1/auth/login | No | — |
| POST | /api/v1/auth/refresh | Refresh token | — |
| POST | /api/v1/auth/logout | JWT | — |
| GET | /api/v1/users | JWT | ADMIN |
| GET | /api/v1/users/me | JWT | — |
| PATCH | /api/v1/users/me | JWT | — |
| GET | /api/v1/products | No | — |
| GET | /api/v1/products/:id | No | — |
| POST | /api/v1/products | JWT | ADMIN |
| PATCH | /api/v1/products/:id | JWT | ADMIN |
| DELETE | /api/v1/products/:id | JWT | ADMIN |

## Convenciones del proyecto
- `synchronize: true` en desarrollo (TypeORM crea/altera tablas automáticamente)
- `whitelist: true` + `forbidNonWhitelisted: true` en ValidationPipe global
- `ClassSerializerInterceptor` global → respeta `@Exclude()` en entidades
- Los roles se asignan desde la tabla `roles` en DB (deben existir los registros 'admin' y 'user')
- Prefijo global: `api/v1`
- Variables de entorno en `.env` (no commitear)
