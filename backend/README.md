# Backend — Historia Clínica

API REST del sistema compartido de Urología y Reumatología.

## Tecnologías

- Node.js 22 o superior.
- Express 5.
- TypeScript con modo estricto.
- PostgreSQL alojado en Neon.
- Prisma ORM 6.
- Zod para validar configuración y solicitudes.
- Helmet y CORS para la configuración HTTP.

## Preparación local

Desde esta carpeta:

```bash
npm install
```

Copiar `.env.example` como `.env` y completar `DATABASE_URL` con la cadena de conexión de desarrollo de Neon.

En PowerShell:

```powershell
Copy-Item .env.example .env
```

No compartir ni subir el archivo `.env`.

## Comandos

```bash
npm run dev
npm run typecheck
npm run typecheck:inicializacion
npm run test:pacientes
npm run test:agenda
npm run test
npm run build
npm run prisma:validar
npm run prisma:generar
```

El servidor de desarrollo se inicia en `http://localhost:3000`.

## Autenticación disponible

Se incorporó una primera implementación de sesiones mediante cookie HttpOnly:

- `POST /api/v1/autenticacion/iniciar-sesion`: recibe `email` y `clave`.
- `GET /api/v1/autenticacion/yo`: devuelve el profesional asociado a la sesión vigente.
- `POST /api/v1/autenticacion/cerrar-sesion`: revoca la sesión y limpia la cookie.

Las contraseñas se verifican con hashes scrypt y las sesiones se almacenan mediante el hash SHA-256 del token. No existe registro público de usuarios.

La autenticación registra inicios, cierres e intentos fallidos. Los intentos se limitan mediante registros persistentes con bloqueo temporal por cuenta e IP. El comando `npm run usuarios:iniciales` permite crear las dos cuentas iniciales después de aplicar la migración correspondiente; requiere variables de entorno temporales y no modifica cuentas existentes. `npm run typecheck:inicializacion` comprueba los tipos del script de aprovisionamiento. Todavía requiere pruebas de integración, controles operativos adicionales y revisión de configuración de producción. No utilizar con datos reales.

## APIs disponibles

### Pacientes

Las rutas están documentadas en `DOCUMENTACION.md`. Requieren autenticación y aplican aislamiento por médico. Incluyen búsqueda paginada, alta y edición de pacientes, antecedentes y coberturas históricas.

### Agenda

La API de agenda permite configurar horarios, registrar ausencias, consultar turnos, crear y reprogramar turnos, cambiar estados y consultar el historial de modificaciones. La duración de cada turno se fija en el servidor en 30 minutos.

## Comprobación inicial

`GET /api/v1/salud`

Comprueba que la API esté activa y ejecuta una consulta simple contra PostgreSQL. Devuelve HTTP 200 cuando ambos servicios responden y HTTP 503 cuando la base de datos no está disponible.

## Estructura

```text
backend/
├── prisma/
│   └── schema.prisma
├── scripts/
│   └── crear-usuarios-iniciales.ts
├── tests/
│   ├── agenda.esquemas.test.ts\n│   └── pacientes.esquemas.test.ts
├── src/
│   ├── configuracion/
│   ├── compartido/
│   ├── middlewares/
│   ├── modulos/
│   │   ├── agenda/
│   │   ├── autenticacion/
│   │   ├── pacientes/
│   │   └── salud/
│   ├── tipos/
│   ├── aplicacion.ts
│   └── servidor.ts
├── .env.example
├── DOCUMENTACION.md
├── package.json
└── tsconfig.json
```

## Documentación

Consultar **[DOCUMENTACION.md](./DOCUMENTACION.md)** para conocer la arquitectura, las convenciones, el flujo de trabajo y una guía explicada de los comandos de Prisma.

El comando `npm run usuarios:iniciales` se reserva para después de aplicar y revisar la primera migración. No ejecutarlo todavía.

## Convenciones

- Nombres propios del proyecto en español, sin tildes en identificadores.
- Los nombres exigidos por bibliotecas y protocolos se conservan.
- Las rutas HTTP se versionan bajo `/api/v1`.
- La lógica de negocio se ubicará en servicios; los controladores solo gestionarán HTTP.
- No se almacenarán secretos en el repositorio.
- No se utilizarán datos clínicos reales en pruebas o datos de ejemplo.

## Estado de esta entrega

Esta entrega incluye configuración del servidor, autenticación y sesiones, controles iniciales de acceso y una primera API de pacientes con antecedentes y coberturas, y una API inicial de agenda, horarios, ausencias y turnos. El esquema completo está modelado, pero todavía no se crearon las migraciones de base de datos ni se completaron consultas y documentos a nivel de API.

**No utilizar con información real de pacientes.** Antes de producción se deberán completar y auditar autenticación, autorización, aislamiento entre profesionales, almacenamiento privado, auditoría, copias de seguridad y controles legales aplicables.
