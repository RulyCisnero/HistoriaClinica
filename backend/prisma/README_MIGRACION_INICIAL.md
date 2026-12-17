# Preparación de la migración inicial

Este procedimiento genera una migración única que contiene el esquema completo de Prisma y las restricciones PostgreSQL adicionales. **No se conecta ni modifica Neon**.

## 1. Generar el SQL base desde el esquema validado

Desde la carpeta `backend`:

```bash
npx prisma migrate diff \
  --from-empty \
  --to-schema-datamodel prisma/schema.prisma \
  --script > prisma/migracion_inicial_revision.sql
```

## 2. Preparar la migración versionada

```bash
npm run prisma:preparar-migracion
```

El script combina el SQL base con `prisma/RESTRICCIONES_COMPLEMENTARIAS.sql` y crea:

- `prisma/migrations/20261216_inicial/migration.sql`
- `prisma/migrations/migration_lock.toml`

El script valida la presencia de tablas y enums esenciales, se niega a sobrescribir una migración existente y no abre conexiones a la base.

## 3. Revisar antes de desplegar

Verificá especialmente:

- que exista una sola migración inicial;
- que `CREATE EXTENSION btree_gist` aparezca antes de las restricciones GiST;
- que estén presentes las protecciones de consultas finalizadas, diagnósticos, extensiones, rectificaciones y auditoría;
- que el SQL no contenga datos, credenciales ni operaciones sobre tablas preexistentes.

Después, validar el esquema y regenerar Prisma Client:

```bash
npm run prisma:validar
npm run prisma:generar
npm run typecheck
npm test
npm run build
```

## Importante

No ejecutar `prisma migrate dev`, `prisma migrate deploy` ni `prisma db push` hasta que se haya revisado y aprobado expresamente la migración completa y el destino de base de datos. El archivo generado es una migración de creación desde cero; no es un script para aplicar sobre una base que ya contiene tablas.
