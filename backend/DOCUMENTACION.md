# Documentación técnica del backend — Historia Clínica

> Documento vivo del proyecto. Se actualizará a medida que incorporemos módulos, decisiones de arquitectura, modelos y endpoints.

## 1. Objetivo

El backend proporciona la API y la persistencia del sistema de gestión del consultorio compartido por dos profesionales: Urología y Reumatología.

El sistema debe mantener separados los registros de cada profesional. Una misma persona puede estar registrada por ambos médicos, pero cada registro, sus antecedentes, consultas, turnos y documentos pertenecen al profesional que lo creó.

Esta aplicación todavía está en desarrollo. No cargar información clínica real hasta completar y revisar los controles de seguridad, privacidad, auditoría y operación.

## 2. Tecnologías

| Tecnología | Uso |
|---|---|
| Node.js 22+ | Entorno de ejecución |
| Express 5 | Servidor HTTP y API REST |
| TypeScript | Tipado estricto |
| PostgreSQL / Neon | Base de datos relacional |
| Prisma ORM 6 | Modelado, consultas y migraciones |
| Zod | Validación de configuración y datos de entrada |
| Helmet | Cabeceras HTTP de seguridad |
| CORS | Control de orígenes habilitados |
| Almacenamiento de archivos | Directorio local privado en desarrollo; proveedor persistente pendiente para producción |

No utilizaremos microservicios. La solución será un monolito modular: una API desplegable, con módulos y responsabilidades separados.

## 3. Arquitectura y responsabilidades

La estructura seguirá una separación por módulos y capas:

- **Rutas:** declaran los endpoints y sus middlewares.
- **Controladores:** traducen HTTP a llamadas de aplicación y construyen respuestas. No contienen reglas de negocio ni consultas directas a Prisma.
- **Servicios:** contienen reglas del negocio y coordinan operaciones.
- **Repositorios:** encapsulan el acceso a datos mediante Prisma.
- **Esquemas:** validan parámetros, query strings y cuerpos de solicitudes.
- **Tipos:** describen contratos y tipos propios del módulo.

Estructura objetivo:

```text
backend/
├── prisma/
│   ├── schema.prisma
│   └── migrations/
├── src/
│   ├── configuracion/
│   ├── modulos/
│   │   ├── autenticacion/
│   │   ├── medicos/
│   │   ├── pacientes/
│   │   ├── turnos/
│   │   ├── agendas/
│   │   ├── consultas/
│   │   ├── documentos/
│   │   └── auditoria/
│   ├── middlewares/
│   ├── compartido/
│   ├── aplicacion.ts
│   └── servidor.ts
├── pruebas/
│   ├── unitarias/
│   ├── integracion/
│   └── datos/
├── .env.example
├── DOCUMENTACION.md
├── package.json
└── tsconfig.json
```

Cada módulo funcional tendrá, cuando corresponda, archivos de rutas, controlador, servicio, repositorio, esquemas y tipos. No crearemos archivos vacíos por anticipado: agregaremos cada capa cuando implementemos el módulo.

## 4. Configuración local

### Requisitos

- Node.js 22 o superior.
- npm.
- Git.
- Acceso al proyecto PostgreSQL de Neon.

### Instalación

Desde la carpeta `backend/`:

```bash
npm install
```

Crear el archivo local de variables de entorno:

PowerShell:

```powershell
Copy-Item .env.example .env
```

Completar `DATABASE_URL` en `.env` con la cadena de conexión de Neon. No pegar credenciales en el código, documentación, capturas, commits ni conversaciones.

El archivo `.env` está excluido de Git. El archivo `.env.example` contiene únicamente nombres y valores ilustrativos.

### Variables actuales

| Variable | Descripción |
|---|---|
| `NODE_ENV` | Entorno: development, test o production |
| `PUERTO` | Puerto HTTP; por defecto 3000. En el entorno local de este proyecto se utiliza 5100. |
| `DATABASE_URL` | Cadena de conexión PostgreSQL |
| `ORIGEN_FRONTEND` | Origen permitido para solicitudes del frontend |

## 5. Comandos habituales del proyecto

Ejecutar desde `backend/`:

| Comando | Qué hace |
|---|---|
| `npm install` | Instala las dependencias declaradas en package.json |
| `npm run dev` | Inicia el servidor en desarrollo con recarga automática mediante tsx |
| `npm run typecheck` | Comprueba los tipos TypeScript sin generar archivos |
| `npm run build` | Compila TypeScript y genera JavaScript en dist/ |
| `npm start` | Ejecuta el servidor compilado |
| `npm run prisma:validar` | Valida la sintaxis y configuración del esquema Prisma |
| `npm run prisma:generar` | Genera Prisma Client a partir del esquema |
| `npm run prisma:migrar -- --name nombre` | Crea y aplica una migración en desarrollo |
| `npm run formato` | Formatea los archivos incluidos en el script |
| `npm run formato:verificar` | Comprueba el formato sin modificar archivos |

## 6. Prisma desde cero

### 6.1 ¿Qué es Prisma?

Prisma es un ORM (Object-Relational Mapper). Es una herramienta que permite trabajar con una base de datos relacional desde TypeScript utilizando modelos y métodos tipados, en lugar de escribir manualmente cada consulta SQL.

Prisma no reemplaza PostgreSQL: PostgreSQL sigue siendo el motor que almacena los datos. Prisma facilita la comunicación entre nuestro código y la base.

Sus tres piezas principales son:

1. **Prisma Schema:** archivo `prisma/schema.prisma`, donde declaramos modelos, campos, relaciones y configuración del cliente.
2. **Prisma Migrate:** herramienta que convierte cambios del esquema en migraciones SQL versionadas.
3. **Prisma Client:** cliente TypeScript generado que usamos desde los repositorios para consultar y modificar datos.

### 6.2 El archivo schema.prisma

Es la definición de nuestro modelo de datos. Actualmente contiene los modelos de identidad y acceso, pacientes, antecedentes, coberturas, agenda, consultas clínicas, documentos y auditoría. Las restricciones SQL complementarias están documentadas en `prisma/RESTRICCIONES_COMPLEMENTARIAS.sql` y se integrarán en la migración inicial.

Ejemplo simplificado de la estructura de un modelo (solo ilustrativo; el esquema real ya contiene modelos completos):

```prisma
model Medico {
  id        String   @id @default(uuid())
  nombre    String
  creadoEn  DateTime @default(now())

  @@map("medicos")
}
```

- `model Medico`: declara un modelo Prisma.
- `id`: campo identificador.
- `@id`: define la clave primaria.
- `@default(uuid())`: genera un identificador UUID.
- `String` y `DateTime`: tipos de los campos.
- `@@map("medicos")`: indica el nombre físico de la tabla en PostgreSQL.

El ejemplo usa un nombre de modelo en singular y mapea la tabla al plural español. Las decisiones definitivas de nombres, relaciones, restricciones y tipos se documentarán antes de crear las primeras tablas.

### 6.3 Comandos de Prisma

#### `npx prisma validate`

Valida que `schema.prisma` tenga sintaxis y configuración correctas. También verifica que estén disponibles las variables de entorno referenciadas por el esquema.

No crea tablas, no modifica la base y no comprueba por sí solo que las credenciales permitan conectarse correctamente.

En nuestro proyecto:

```bash
npm run prisma:validar
```

#### `npx prisma generate`

Genera Prisma Client según los modelos y configuración del esquema. Ese cliente proporciona los métodos TypeScript que usaremos en los repositorios.

Hay que volver a ejecutarlo cuando cambie el esquema. En este proyecto:

```bash
npm run prisma:generar
```

Generar el cliente no crea ni modifica tablas en PostgreSQL.

#### `npx prisma migrate dev --name inicial`

Se utiliza durante el desarrollo. Compara el esquema Prisma con el historial de migraciones, genera una nueva migración SQL cuando detecta cambios y la aplica a la base configurada.

En nuestro proyecto:

```bash
npm run prisma:migrar -- --name inicial
```

El texto después de `--name` describe el cambio. Algunos ejemplos futuros:

```bash
npm run prisma:migrar -- --name crear_medicos_y_usuarios
npm run prisma:migrar -- --name agregar_pacientes
npm run prisma:migrar -- --name relacionar_consultas_y_documentos
```

Cada migración queda guardada en `prisma/migrations/` y debe versionarse en Git. Así todos los entornos pueden aplicar la misma evolución de la base.

#### `npx prisma migrate status`

Muestra el estado del historial de migraciones y permite detectar si hay migraciones pendientes o diferencias entre el historial local y el aplicado en la base.

```bash
npx prisma migrate status
```

#### `npx prisma migrate deploy`

Aplica en un entorno de despliegue las migraciones que ya fueron creadas y versionadas. No crea migraciones nuevas ni se utiliza para diseñar cambios durante el desarrollo.

Se utilizará en el proceso de despliegue del backend.

#### `npx prisma studio`

Abre una interfaz gráfica local para explorar los registros de la base y, según los permisos, editarlos.

```bash
npx prisma studio
```

Es una herramienta de desarrollo. No se debe exponer públicamente ni utilizar sin controles sobre datos clínicos reales.

#### `npx prisma db pull`

Lee la estructura de una base existente e intenta reflejarla en `schema.prisma`. Se utiliza principalmente cuando la base ya existe y queremos introspectarla.

No será nuestro flujo habitual porque vamos a definir el modelo en Prisma y crear la base mediante migraciones.

#### `npx prisma db push`

Sincroniza el esquema Prisma con la base sin crear un historial de migraciones. Puede ser útil para prototipos descartables, pero no será nuestro procedimiento para este sistema.

Para Historia Clínica vamos a utilizar Prisma Migrate y mantener migraciones versionadas.

#### `npx prisma migrate reset`

Reinicia la base de desarrollo, elimina los datos y vuelve a aplicar las migraciones. Es destructivo.

No ejecutarlo en una base con información que se quiera conservar y nunca utilizarlo como procedimiento de producción.

#### `npx prisma format`

Formatea el archivo `schema.prisma` para mantener una estructura consistente.

```bash
npx prisma format
```

### 6.4 Flujo normal al cambiar el modelo

Cuando agreguemos o modifiquemos una tabla o relación:

1. Editar `prisma/schema.prisma`.
2. Ejecutar `npm run prisma:validar`.
3. Ejecutar `npx prisma format`.
4. Crear y aplicar la migración con `npm run prisma:migrar -- --name descripcion_del_cambio`.
5. Ejecutar `npm run prisma:generar` si hace falta regenerar el cliente (Migrate normalmente lo genera durante el flujo de desarrollo).
6. Revisar los archivos SQL generados en `prisma/migrations/`.
7. Probar el cambio y guardar esquema y migración en Git.

No editar manualmente una migración que ya se aplicó en otros entornos sin analizar cómo reconciliar el historial. Las migraciones son parte del historial de la base.

### 6.5 ¿Qué comando uso según lo que quiero hacer?

| Necesidad | Comando |
|---|---|
| Revisar si el esquema tiene errores | `npm run prisma:validar` |
| Generar el cliente TypeScript | `npm run prisma:generar` |
| Crear una migración durante desarrollo | `npm run prisma:migrar -- --name descripcion` |
| Ver el estado de migraciones | `npx prisma migrate status` |
| Aplicar migraciones en despliegue | `npx prisma migrate deploy` |
| Explorar datos localmente | `npx prisma studio` |
| Formatear el esquema | `npx prisma format` |
| Leer una estructura existente | `npx prisma db pull` |

## 7. API y comprobación de salud

El servidor local se inicia con:

```bash
npm run dev
```

Endpoint inicial:

```http
GET /api/v1/salud
```

URL local (configuración actual):

```text
http://localhost:5100/api/v1/salud
```

El puerto se puede cambiar mediante `PUERTO`; si no se define, el backend utiliza 3000.

La respuesta HTTP 200 indica que la API está activa y que la consulta simple a PostgreSQL respondió. HTTP 503 indica que la API está activa pero no pudo comprobar la conexión a la base.

Este endpoint es una comprobación técnica básica, no una prueba integral de disponibilidad ni de seguridad.

## 8. Convenciones del proyecto

- Usar español argentino en documentación, comentarios, mensajes y nombres propios del dominio.
- Identificadores técnicos en español, sin tildes ni espacios: `fechaNacimiento`, `medicoId`, `pacientes`.
- Mantener en inglés los nombres que exijan las herramientas, protocolos o bibliotecas: `PrismaClient`, `HttpOnly`, `SameSite`, `process.env`.
- Rutas bajo `/api/v1`.
- Mantener cada módulo separado por responsabilidad.
- Validar todas las entradas externas.
- No devolver errores internos, secretos ni detalles de infraestructura al cliente en producción.
- No guardar archivos PDF o imágenes como Base64 en PostgreSQL; guardar metadatos y utilizar almacenamiento privado.
- No confiar en el frontend para aplicar permisos.

## 9. Seguridad y aislamiento por profesional

Toda operación sobre pacientes, antecedentes, turnos, consultas y documentos debe limitarse al médico autenticado en el servidor.

La separación no se resolverá ocultando pantallas en React. Se aplicará en servicios y consultas a la base, con claves foráneas y restricciones adecuadas.

La autenticación prevista utilizará sesiones administradas por el backend y cookies seguras HttpOnly. Antes de producción también deberán completarse protección CSRF, configuración de CORS y dominios, expiración y revocación de sesiones, rate limiting, auditoría y pruebas de acceso cruzado.

Los documentos se almacenan actualmente en un directorio local privado. El backend comprueba permisos antes de autorizar su descarga. El almacenamiento actual es local y privado; aún debe definirse e implementarse un proveedor persistente para despliegues, porque el disco local de muchos hostings es efímero. Supabase Storage no debe considerarse implementado.

## 10. Modelo de datos: identidad y acceso

El esquema Prisma contiene actualmente identidad y acceso, pacientes, antecedentes, coberturas, agenda, consultas, documentos y auditoría:

### `Medico`

Representa al profesional y su especialidad. La especialidad es un dato del médico, no un rol editable por el usuario. En esta aplicación se contemplan `UROLOGIA` y `REUMATOLOGIA`.

- `id`: UUID generado por PostgreSQL/Prisma en la aplicación.
- `nombre`, `apellido`: datos de identificación del profesional.
- `especialidad`: valor del enum `Especialidad`.
- `matricula`: opcional; se conserva como texto para no perder formatos.
- `activo`: permite deshabilitar el acceso operativo sin borrar al profesional.
- `creadoEn`, `actualizadoEn`: trazabilidad temporal.

La relación con `Usuario` es uno a uno: un médico tiene como máximo una cuenta.

### `Usuario`

Representa las credenciales de acceso del profesional.

- `medicoId` es único: impide asociar más de una cuenta al mismo médico.
- `email` es único en la base. El servicio deberá normalizarlo (quitar espacios y convertirlo a minúsculas) antes de guardarlo y buscarlo.
- `claveHash` almacena únicamente el hash de la contraseña. Nunca guardar la contraseña original.
- `activo` permite bloquear una cuenta sin eliminarla.
- `ultimoAcceso` registra el último inicio de sesión exitoso.

El usuario no tiene un campo de rol ni puede cambiar la especialidad: ambas cosas se derivan de la relación con su médico.

### `Sesion`

Representa una sesión autenticada emitida por el backend.

- `tokenHash` almacena el hash SHA-256 del token aleatorio enviado al navegador mediante cookie segura; no se almacena el token en claro.
- `expiraEn` define el vencimiento.
- `revocadaEn` permite cerrar o invalidar una sesión antes de su vencimiento.
- `ultimoUsoEn` permite registrar actividad reciente.
- Los índices facilitan consultar sesiones vigentes por usuario.

Al cerrar sesión, el backend revocará la sesión y limpiará la cookie. La validación de sesión debe comprobar vencimiento, revocación y estado activo del usuario y del médico.

### Decisiones y límites

- Los identificadores son UUID y los nombres físicos de tablas/columnas se mantienen en español mediante `@@map` y `@map`.
- Las fechas de auditoría y sesión se guardan como instantes con zona horaria (`Timestamptz`). La interfaz las presentará en la zona `America/Argentina/Buenos_Aires`.
- Las restricciones de unicidad de email son sensibles a mayúsculas en PostgreSQL con esta definición. Por eso el servicio debe normalizar el email antes de persistirlo; si se necesitara imponerlo también a nivel SQL, se agregaría un índice único sobre `lower(email)` mediante una migración SQL.
- La estructura persistente se complementa con autenticación, sesiones, hashing y endpoints implementados en los módulos correspondientes.
- El aislamiento por profesional se aplica en estas relaciones mediante una clave foránea compuesta desde antecedentes y coberturas hacia el par paciente/médico. Las entidades de agenda, consultas, documentos y auditoría ya están definidas. La seguridad debe verificarse además mediante pruebas de integración y restricciones de base de datos; la mera existencia de las relaciones no alcanza.


## 11. Modelo de datos: pacientes, antecedentes y coberturas

### `Paciente`

Cada paciente pertenece a un único médico mediante `medicoId`. No existe una ficha clínica global compartida: si la misma persona consulta a ambos profesionales, cada uno tendrá su propio registro.

- `dni` se almacena como texto para conservar formatos y ceros iniciales. Su unicidad se aplica dentro del registro de cada médico mediante `@@unique([medicoId, dni])`.
- `fechaNacimiento` utiliza tipo SQL `DATE`, porque representa una fecha civil y no un instante horario.
- `estado` permite marcar el registro como activo o inactivo sin eliminarlo.
- El índice por médico, apellido y nombre facilita la búsqueda nominal dentro del ámbito autorizado.
- La clave única compuesta `[id, medicoId]` permite que las tablas dependientes validen la pertenencia del paciente al profesional correcto.

### `Antecedente`

Un paciente puede tener múltiples antecedentes, cada uno como registro independiente.

Categorías disponibles:
- `PERSONAL`
- `FAMILIAR`
- `ALERGIA`
- `MEDICACION_HABITUAL`
- `OTRO`

Cada registro contiene descripción, fechas opcionales de inicio y fin, y un indicador `activo`. Desactivar un antecedente conserva el dato histórico; no equivale a borrarlo.

La relación utiliza las columnas `pacienteId` y `medicoId` contra la clave compuesta del paciente. Esto evita que un antecedente quede asociado accidentalmente a un paciente de otro profesional.

### `CoberturaMedica`

La cobertura se modela como historial, no como un único campo editable del paciente.

- `prestador` identifica la obra social o prepaga.
- `plan` y `numeroAfiliado` son opcionales.
- `vigenteDesde` y `vigenteHasta` representan el período de vigencia.
- `activa` permite indicar si el registro sigue operativo sin eliminar coberturas anteriores.

La aplicación deberá validar que la fecha de fin no sea anterior a la fecha de inicio y que no se marque como vigente una cobertura fuera de su período. Cuando incorporemos consultas, guardaremos además una copia de los datos de cobertura utilizados en cada atención, para preservar el contexto histórico aunque luego cambie la cobertura del paciente.

### Restricciones y validaciones pendientes

Prisma define las claves, relaciones e índices principales, pero algunas reglas requieren validación adicional en los servicios y/o restricciones SQL:

- Normalizar el DNI antes de persistirlo y buscarlo; definir explícitamente qué caracteres se aceptan.
- Validar fechas de antecedentes y coberturas.
- Evitar coberturas vigentes superpuestas si esa es la regla operativa que se acuerde.
- Aplicar autorización por médico en todas las operaciones del backend, sin confiar en identificadores enviados por el navegador.
- Auditar modificaciones relevantes de datos personales y clínicos.

La estructura no autoriza todavía a cargar datos reales: faltan autenticación completa, autorización, auditoría, pruebas y revisión de seguridad.


## 12. Modelo de datos: agenda y turnos

El esquema incorpora los modelos de agenda del profesional. Cada horario, ausencia, turno e historial queda asociado al médico responsable.

### `HorarioMedico`

Define los bloques semanales de atención del profesional.

- `diaSemana` utiliza el enum `DiaSemana`.
- `horaInicio` y `horaFin` utilizan el tipo SQL `TIME`, porque representan horas del día y no instantes.
- Se permiten varios bloques por día para contemplar pausas entre horarios.
- `activo` permite deshabilitar un bloque sin eliminar su configuración histórica.

La capa de servicio deberá validar que la hora de fin sea posterior a la de inicio y que los bloques activos del mismo médico no se superpongan.

### `AusenciaMedica`

Representa un período en el que el profesional no atenderá.

- `fechaInicio` y `fechaFin` son instantes con zona horaria.
- `motivo` es opcional.
- Los períodos se consultan por médico y rango de fechas.

La capa de servicio deberá validar que el fin sea posterior al inicio y advertir si la ausencia se superpone con turnos existentes. No se cancelarán turnos automáticamente: la resolución será manual, de acuerdo con la decisión funcional del proyecto.

### `Turno`

Representa una reserva cargada manualmente por el profesional.

- Pertenece a un médico y a un paciente.
- La relación compuesta con `Paciente` impide asignar un paciente perteneciente a otro profesional.
- `fechaInicio` y `fechaFin` se guardan como instantes con zona horaria.
- Los estados disponibles son `PENDIENTE`, `CONFIRMADO`, `ATENDIDO`, `CANCELADO` y `AUSENTE`.
- Los turnos nuevos comienzan en estado `PENDIENTE`.
- La duración funcional acordada es fija: 30 minutos.

La duración no queda garantizada únicamente por el tipo de dato Prisma. Se impondrá una restricción SQL en una migración revisada y se validará también en el servicio. La prevención de superposiciones entre turnos activos del mismo profesional requiere una restricción de exclusión de PostgreSQL o una estrategia transaccional equivalente; no debe depender solamente de una comprobación previa en la interfaz.

### `HistorialTurno`

Registra las operaciones relevantes realizadas sobre un turno: creación, reprogramación, cambio de estado y modificación.

Conserva fechas y estados anteriores/nuevos, usuario responsable, motivo opcional y fecha de registro. La relación compuesta con turno y usuario exige que ambos pertenezcan al mismo médico.

El historial será de solo agregado desde la aplicación: las operaciones ordinarias no deben actualizar ni borrar registros históricos.

### Reglas que implementará la capa de aplicación

- Un turno dura exactamente 30 minutos.
- No se permiten superposiciones de turnos no cancelados del mismo profesional.
- Un turno debe pertenecer al horario laboral configurado, salvo una excepción explícita que el servicio deberá controlar.
- No se asignan turnos dentro de ausencias médicas.
- Reprogramar modifica el turno existente y agrega un registro de historial en la misma transacción.
- Cancelar conserva el turno y permite registrar un motivo opcional.
- El médico autenticado se obtiene de la sesión; nunca se toma el ámbito de autorización de un `medicoId` enviado por el navegador.


## 13. Modelo de datos: consultas clínicas

### `Consulta`

Representa una atención clínica vinculada a un paciente y a un profesional. Puede originarse desde un turno (relación opcional) o registrarse de manera independiente.

- `tipo`: `PRIMERA_CONSULTA` o `SEGUIMIENTO`. La aplicación propondrá el tipo según los antecedentes de consultas del paciente, pero permitirá la corrección manual.
- `estado`: `BORRADOR` o `FINALIZADA`. Los borradores se pueden guardar manualmente y continuar editando. La finalización debe bloquear modificaciones ordinarias.
- Los campos comunes incluyen motivo, síntomas/evolución, examen físico, estudios revisados, plan y observaciones.
- Si se vincula una cobertura, se guardan también prestador, plan y número de afiliado como snapshot histórico. La consulta no debe depender de que la cobertura siga activa en el presente.
- `finalizadaEn` registra cuándo se confirmó la consulta.

La relación compuesta con paciente, turno y cobertura mantiene el ámbito del médico. El servicio también debe comprobar que el paciente del turno coincida con el paciente de la consulta.

### Diagnósticos

`DiagnosticoConsulta` permite registrar uno o varios diagnósticos de texto libre y marcar uno como principal. La regla de negocio debe impedir más de un diagnóstico principal por consulta.

### Formularios por especialidad

Se incorporan dos extensiones independientes:

- `ConsultaUrologia`
- `ConsultaReumatologia`

Cada extensión posee un campo JSONB `datos` para almacenar la sección específica de la especialidad, sin mezclarla con los campos comunes. Es una estructura inicial flexible: antes de producción debemos definir y validar el contrato de datos de cada formulario con los profesionales. No se deben inventar campos clínicos ni aceptar propiedades arbitrarias desde el navegador; cada especialidad tendrá un esquema Zod explícito.

La aplicación deberá verificar que el médico tenga la especialidad correspondiente antes de crear la extensión. Una consulta no debe tener simultáneamente las dos extensiones.

### Rectificaciones

`RectificacionConsulta` conserva correcciones posteriores a la finalización como registros nuevos con contenido, motivo, usuario y fecha. No reemplaza ni modifica el documento clínico original. Las rectificaciones son de solo agregado desde la aplicación.

## 14. Documentos clínicos y auditoría

### `DocumentoClinico`

Registra los metadatos de un archivo asociado obligatoriamente a un paciente y opcionalmente a una consulta.

- Nombre original, categoría, tipo MIME, tamaño, descripción y clave privada de almacenamiento.
- El binario no se guarda en PostgreSQL.
- La clave de almacenamiento debe ser opaca, no predecible y única.
- El backend valida extensión, MIME real, tamaño máximo y permisos antes de aceptar o entregar un archivo.
- El acceso se realiza mediante backend o enlaces firmados de corta duración; el bucket no debe ser público.
- Si el documento se asocia a una consulta, el servicio debe verificar que consulta y paciente sean del mismo médico y que correspondan al mismo paciente.

### `Auditoria`

Registra acciones relevantes, incluyendo altas, modificaciones, consultas de datos sensibles, finalizaciones, rectificaciones e inicios/cierres de sesión.

Los campos JSONB permiten conservar diferencias o metadatos de la operación. No se deben registrar contraseñas, tokens, cookies, secretos ni copias innecesarias de contenido clínico. La auditoría debe ser de solo agregado para el usuario de aplicación y restringir el acceso de lectura.

## 15. Reglas de integridad y seguridad que requieren servicios o SQL

Prisma modela las relaciones y restricciones declarativas, pero las siguientes reglas se completarán con esquemas Zod, servicios transaccionales y restricciones SQL revisadas:

- La especialidad del médico debe coincidir con la extensión clínica que se crea.
- Una consulta vinculada a un turno debe usar el mismo médico y paciente.
- Una consulta finalizada no se edita ni elimina; las correcciones se registran como rectificaciones.
- La consulta debe conservar snapshot de cobertura cuando se utilice una.
- No más de un diagnóstico principal por consulta.
- Los documentos deben vincularse a consultas del mismo paciente y profesional.
- Los registros de auditoría y los historiales no se actualizan ni eliminan desde operaciones ordinarias.
- La duración y exclusión de turnos, rangos de horarios y ausencias se deben imponer en la base además de validarse en servicios.
- Toda consulta a datos de pacientes se filtra por el médico autenticado. El identificador de médico nunca se toma como autoridad desde el cliente.

## 16. Autenticación y sesiones: primera implementación

El módulo `autenticacion` expone los siguientes endpoints bajo `/api/v1/autenticacion`:

| Método | Endpoint | Comportamiento |
|---|---|---|
| POST | `/iniciar-sesion` | Valida credenciales y crea una sesión |
| GET | `/yo` | Devuelve la identidad asociada a la sesión vigente |
| POST | `/cerrar-sesion` | Revoca la sesión actual y limpia la cookie |

### Contraseñas

El backend utiliza `scrypt` de Node.js con sal aleatoria por contraseña y comparación de hashes en tiempo constante. En la base se almacena únicamente el resultado derivado, nunca la contraseña original.

### Tokens y sesiones

- El token de sesión se genera con un generador criptográfico seguro.
- El navegador recibe el token mediante una cookie `HttpOnly`; JavaScript del frontend no puede leerlo.
- La base almacena solamente el hash SHA-256 del token.
- La duración inicial configurada es de siete días.
- El middleware verifica revocación, vencimiento y estado activo de usuario y médico.
- El cierre de sesión revoca el registro persistente y elimina la cookie del navegador.

### Protección de solicitudes

El módulo valida el encabezado `Origin` en operaciones que modifican estado. CORS permite credenciales únicamente desde el origen configurado en `ORIGEN_FRONTEND`. En producción la cookie utiliza `Secure` y `SameSite=None`, por lo que exige HTTPS.

La protección por origen es una defensa CSRF adicional, no reemplaza una revisión completa de despliegue, dominios, proxies y políticas de cookies.

### Identidad y autorización

La identidad autenticada se incorpora a la solicitud desde la sesión persistida. Los módulos de negocio deben obtener siempre `medicoId` desde ese contexto y nunca confiar en un identificador enviado por el cliente.

No hay endpoint público para crear cuentas ni para elegir especialidad. La especialidad se obtiene del médico relacionado con el usuario.

### Limitación persistente de intentos\n\nSe incorpora el modelo `IntentoAcceso`, que conserva contadores mediante hashes SHA-256 de identificadores de cuenta e IP, sin guardar el correo ni la dirección IP como clave de bloqueo. La política inicial bloquea una cuenta después de cinco intentos fallidos y una IP después de veinte, durante quince minutos. Un inicio de sesión correcto elimina los contadores correspondientes. Estos valores son parámetros iniciales y deberán ajustarse con pruebas y monitoreo.\n\nLos intentos fallidos, inicios y cierres de sesión generan eventos de auditoría. Los eventos no guardan contraseñas, tokens ni contenido clínico. La auditoría de intentos fallidos puede asociarse al usuario cuando la cuenta existe; para cuentas desconocidas se registra el evento sin inventar una identidad.\n\n### Aprovisionamiento de las cuentas iniciales\n\nEl script `scripts/crear-usuarios-iniciales.ts` crea en una única transacción los dos médicos y sus usuarios iniciales: Urología y Reumatología. Las especialidades y los nombres están fijados en el script; el operador solo proporciona correos y contraseñas mediante variables de entorno temporales. Las contraseñas deben tener al menos 14 caracteres. El script se niega a sobrescribir usuarios existentes y no expone un endpoint de registro.\n\nComando: `npm run usuarios:iniciales`. Debe ejecutarse únicamente después de aplicar la migración que crea las tablas correspondientes. Las variables `MEDICO_*_CLAVE` deben retirarse del entorno al terminar. No cargar estos secretos en el repositorio ni en servicios de despliegue de la API.\n\n### Pendientes antes de producción

- Ejecutar el aprovisionamiento de las dos cuentas iniciales después de crear las tablas y verificar el procedimiento en un entorno de desarrollo.
- Definir e implementar el restablecimiento seguro de credenciales.
- Probar bajo concurrencia el bloqueo persistente por cuenta e IP y ajustar umbrales con monitoreo.
- Completar auditoría de operaciones clínicas sensibles y probar la integridad del registro de auditoría.
- Pruebas automatizadas de expiración, revocación, cookie, CORS, CSRF y aislamiento entre médicos.
- Configuración de HTTPS, dominios y secretos en el entorno de despliegue.
- Revisión independiente de seguridad.

Esta primera implementación es una base de desarrollo y no constituye una certificación de seguridad ni habilita el uso con información clínica real.

## 17. Módulo de pacientes: primera capa de API

El módulo `pacientes` se registra bajo `/api/v1/pacientes`. Todas sus rutas requieren una sesión vigente y las operaciones que modifican datos también validan el origen de la solicitud.

| Método | Ruta | Función |
|---|---|---|
| GET | `/api/v1/pacientes` | Búsqueda paginada por DNI, nombre y apellido; filtro por estado |
| POST | `/api/v1/pacientes` | Alta de paciente |
| GET | `/api/v1/pacientes/:pacienteId` | Ficha, antecedentes y coberturas |
| PATCH | `/api/v1/pacientes/:pacienteId` | Actualización de datos y estado |
| POST | `/api/v1/pacientes/:pacienteId/antecedentes` | Alta de antecedente |
| PATCH | `/api/v1/pacientes/:pacienteId/antecedentes/:antecedenteId` | Edición o inactivación de antecedente |
| POST | `/api/v1/pacientes/:pacienteId/coberturas` | Alta de cobertura |
| POST | `/api/v1/pacientes/:pacienteId/coberturas/:coberturaId/finalizar` | Cierre de vigencia |

### Aislamiento y validaciones

- El `medicoId` y el `usuarioId` se obtienen exclusivamente de la sesión; el contrato rechaza propiedades adicionales.
- Cada búsqueda y operación de paciente filtra por el médico autenticado.
- El DNI se normaliza quitando puntos, espacios y guiones; la unicidad se mantiene por médico.
- Las respuestas no incluyen hashes de contraseñas ni tokens.
- Las entradas se validan con Zod, incluyendo UUID, fechas, email, longitudes y paginación.
- Las bajas de pacientes y antecedentes son lógicas; se conserva el registro.
- El historial de coberturas no se sobrescribe: se finaliza la vigencia y se crea un nuevo registro.
- Se auditan altas, modificaciones y accesos a la ficha. La auditoría registra metadatos de la acción y evita copiar datos clínicos completos.
- La creación de coberturas se ejecuta con aislamiento Serializable para reducir conflictos concurrentes al mantener una única cobertura activa por paciente y médico.

La validación de aplicación no reemplaza restricciones de base de datos. Antes de migrar se deben agregar y probar restricciones SQL para reglas que dependan de índices parciales y rangos de fechas. La primera migración sigue pendiente.

## 18. Módulo de agenda y turnos: primera capa de API

El módulo se registra bajo `/api/v1/agenda`. Todas las rutas requieren una sesión válida; las operaciones que modifican información también verifican el origen de la solicitud. El profesional se obtiene siempre de la sesión.

| Método | Ruta | Función |
|---|---|---|
| GET | `/horarios` | Listar horarios propios |
| POST | `/horarios` | Crear rango horario semanal |
| PATCH | `/horarios/:horarioId` | Modificar o desactivar un horario |
| POST | `/ausencias` | Registrar ausencia |
| GET | `/agenda?desde=AAAA-MM-DD&hasta=AAAA-MM-DD` | Consultar turnos, ausencias y horarios |
| POST | `/turnos` | Crear turno pendiente |
| PATCH | `/turnos/:turnoId/reprogramar` | Reprogramar el mismo turno |
| PATCH | `/turnos/:turnoId/estado` | Confirmar, atender, cancelar o marcar ausente |
| GET | `/turnos/:turnoId/historial` | Consultar historial de cambios |

### Reglas de negocio aplicadas

- Duración fija de 30 minutos, calculada por el servidor; el cliente no puede enviar una duración alternativa.
- Las fechas de turnos y ausencias deben incluir zona horaria explícita. La interpretación del horario semanal utiliza `America/Argentina/Buenos_Aires`.
- Los turnos nuevos y reprogramados deben ser futuros.
- El turno debe quedar dentro de un rango horario activo del profesional y no puede cruzar medianoche.
- No se permite reservar sobre ausencias ni superponer turnos activos del mismo profesional.
- Solo se reservan pacientes activos pertenecientes al médico autenticado.
- La reprogramación actualiza el turno existente y agrega el cambio al historial.
- Las transiciones de estado son explícitas; los estados atendido, cancelado y ausente son terminales.
- Las ausencias no se registran si ya existen turnos que ocupan ese horario (pendientes, confirmados, atendidos o ausentes); tampoco se permiten ausencias superpuestas.
- Las operaciones críticas usan transacciones Serializable y devuelven conflicto recuperable cuando PostgreSQL detecta concurrencia.
- La consulta de agenda limita el rango a 32 días y devuelve datos del paciente acotados a lo necesario para la agenda.
- Se auditan altas y cambios de horarios, ausencias y turnos. El historial de turnos conserva fechas y estados anteriores/nuevos.

### Límites y validaciones pendientes

La validación en servicio reduce conflictos, pero no sustituye una restricción de base de datos. Antes de la primera migración se debe incorporar y probar una restricción PostgreSQL de exclusión para impedir solapamientos incluso ante escrituras concurrentes externas, excluyendo turnos cancelados. También deben revisarse índices y reglas de coherencia temporal mediante SQL de migración.

La API rechaza cambios de horarios que dejen turnos futuros pendientes o confirmados fuera de los rangos activos resultantes. La interfaz deberá explicar el conflicto y facilitar su resolución manual.

## 19. Estado actual y próximos pasos

### Implementado en el esquema Prisma y API inicial

- API inicial de pacientes, antecedentes y coberturas, protegida por sesión y con aislamiento por médico.
- API inicial de agenda, horarios, ausencias, turnos e historial, con duración fija, validaciones de disponibilidad y auditoría.

### Implementado en el esquema Prisma

- Identidad: médicos, usuarios y sesiones.
- Pacientes independientes por médico, con DNI único dentro de cada registro profesional.
- Antecedentes múltiples, categorizados e inactivables.
- Historial de coberturas médicas.
- Relaciones compuestas para impedir que antecedentes y coberturas se asocien a pacientes de otro médico.
- Agenda: horarios semanales, ausencias, turnos e historial de modificaciones.
- Consultas, diagnósticos, extensiones por especialidad, rectificaciones, documentos y auditoría.

### Pendiente

1. Ejecutar formato, validación Prisma, generación de cliente, typecheck, pruebas de esquemas y build en el entorno local.
2. Corregir los errores que aparezcan y completar pruebas de integración con PostgreSQL de desarrollo.
3. Revisar la configuración de Neon y comprobar el endpoint de salud sin ejecutar migraciones.
4. Completar pruebas de aislamiento entre los dos profesionales para pacientes, antecedentes y coberturas.
5. Completar pruebas de integración y restricciones SQL de agenda para impedir solapamientos a nivel de base de datos.
6. Incorporar consultas, formularios específicos por especialidad, diagnósticos y rectificaciones.
7. Incorporar documentos clínicos con almacenamiento privado y auditoría de acceso.
8. Revisar restricciones SQL adicionales y aprobar el modelo relacional antes de crear la primera migración.

**No crear migraciones ni ejecutar el aprovisionamiento de usuarios hasta completar la revisión de integridad y validar el esquema en el entorno local.**

---

**Recordatorio:** nunca subir `.env`, contraseñas, cadenas de conexión, tokens ni archivos clínicos al repositorio. Utilizar únicamente datos ficticios en desarrollo y pruebas.
