# Auditoría de aislamiento entre profesionales

Fecha de revisión: 2026-12-16
Rama revisada: `feature/demo-frontend`
Alcance: pacientes, agenda, consultas, documentos y relaciones Prisma.

## Resultado ejecutivo

La revisión estática no detectó una ruta de acceso directo a datos de otro profesional en los servicios inspeccionados. El identificador del médico se recibe desde el contexto autenticado y las consultas principales filtran por `medicoId`. Las rutas de los cuatro módulos aplican `requerirAutenticacion` globalmente y las mutaciones agregan `verificarOrigen`.

La revisión estática no sustituye pruebas de integración con dos cuentas y una base PostgreSQL de prueba. Por lo tanto, el aislamiento queda **revisado en código, pero pendiente de certificación dinámica**.

## Controles verificados

- Pacientes: listados y fichas usan `medicoId`; antecedentes y coberturas verifican médico, paciente e identificador del registro.
- Agenda: horarios, ausencias, turnos, agenda e historial filtran por `medicoId`. Los cambios de horario y turno verifican primero la pertenencia del registro.
- Consultas: lectura, actualización, finalización y rectificación verifican `medicoId`; diagnósticos y extensiones clínicas se guardan con el mismo identificador.
- Documentos: listado y descarga filtran por `medicoId`; la descarga no permite obtener un archivo solamente conociendo su ID.
- Rutas: pacientes, agenda, consultas y documentos aplican autenticación en el router.
- Prisma: claves foráneas compuestas impiden cruzar médico/paciente, médico/consulta, médico/usuario y médico/turno. La relación de documento con consulta también exige coincidencia de paciente y médico.

## Hallazgo corregido

**DOC-01 — Ventana TOCTOU al subir documentos (riesgo bajo/medio).**

Antes, la pertenencia y el estado activo del paciente, y la pertenencia de la consulta, se verificaban antes de abrir la transacción que insertaba el documento. Aunque las claves foráneas compuestas ya impedían vincular datos de otro profesional o paciente, el estado del paciente podía cambiar entre la validación y la inserción.

Corrección: las comprobaciones se ejecutan ahora dentro de la misma transacción que crea el documento y registra la auditoría. Las claves foráneas compuestas continúan siendo la última barrera de integridad.

## Riesgos y límites pendientes

1. **Prueba dinámica de aislamiento:** ejecutar con dos cuentas distintas. La cuenta A debe recibir 404 (sin revelar existencia) al consultar/alterar IDs de B, y no debe descargar documentos de B.
2. **Base de prueba aislada:** todavía no se ejecutó una batería PostgreSQL real con dos médicos, pacientes, turnos, consultas y documentos.
3. **Almacenamiento de archivos:** el backend actual usa almacenamiento en disco local. En plataformas con filesystem efímero, los archivos pueden perderse al reiniciar o desplegar. Antes de producción debe utilizarse almacenamiento privado persistente/objeto, con autorización en cada descarga.
4. **Defensa en profundidad:** el aislamiento depende de que todas las consultas futuras mantengan el filtro del médico autenticado. Puede evaluarse Row-Level Security de PostgreSQL en una etapa posterior; no se agrega ahora porque requiere diseño de contexto transaccional y pruebas específicas.

## Matriz de pruebas de integración pendiente

Con dos médicos A y B y registros propios de cada uno:

| Recurso | Acción de A sobre ID de B | Resultado esperado |
|---|---|---|
| Paciente | GET ficha / PATCH | 404, sin cambios |
| Antecedente | PATCH usando paciente y antecedente de B | 404, sin cambios |
| Cobertura | finalizar cobertura de B | 404, sin cambios |
| Horario | PATCH horario de B | 404, sin cambios |
| Turno | reprogramar / cambiar estado / historial de B | 404, sin cambios |
| Consulta | GET / PATCH / finalizar / rectificar consulta de B | 404, sin cambios |
| Documento | listar paciente B / descargar documento B | 404, sin datos ni archivo |
| Asociación | crear turno/consulta/documento de A usando paciente o consulta de B | rechazo; nunca crear asociación cruzada |

Verificar también el caso inverso (B sobre A), los listados generales y que los registros propios de cada profesional sigan siendo accesibles.

## Criterio de cierre

La auditoría estática queda cerrada con DOC-01 corregido. La certificación completa requiere ejecutar la matriz anterior en una base PostgreSQL de test y comprobar respuestas HTTP, ausencia de mutaciones y registros de auditoría.
