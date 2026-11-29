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
npm run build
npm run prisma:validar
npm run prisma:generar
```

El servidor de desarrollo se inicia en `http://localhost:3000`.

## Comprobación inicial

`GET /api/v1/salud`

Comprueba que la API esté activa y ejecuta una consulta simple contra PostgreSQL. Devuelve HTTP 200 cuando ambos servicios responden y HTTP 503 cuando la base de datos no está disponible.

## Estructura

```text
backend/
├── prisma/
│   └── schema.prisma
├── src/
│   ├── configuracion/
│   ├── middlewares/
│   ├── modulos/
│   │   └── salud/
│   ├── compartido/
│   ├── aplicacion.ts
│   └── servidor.ts
├── .env.example
├── DOCUMENTACION.md
├── package.json
└── tsconfig.json
```

## Documentación

Consultar **[DOCUMENTACION.md](./DOCUMENTACION.md)** para conocer la arquitectura, las convenciones, el flujo de trabajo y una guía explicada de los comandos de Prisma.

## Convenciones

- Nombres propios del proyecto en español, sin tildes en identificadores.
- Los nombres exigidos por bibliotecas y protocolos se conservan.
- Las rutas HTTP se versionan bajo `/api/v1`.
- La lógica de negocio se ubicará en servicios; los controladores solo gestionarán HTTP.
- No se almacenarán secretos en el repositorio.
- No se utilizarán datos clínicos reales en pruebas o datos de ejemplo.

## Estado de esta entrega

Esta primera base incluye configuración del servidor, validación del entorno, cliente Prisma y comprobación de conectividad. Los módulos clínicos, la autenticación y las migraciones de dominio se incorporarán en etapas posteriores.

**No utilizar con información real de pacientes.** Antes de producción se deberán completar y auditar autenticación, autorización, aislamiento entre profesionales, almacenamiento privado, auditoría, copias de seguridad y controles legales aplicables.
