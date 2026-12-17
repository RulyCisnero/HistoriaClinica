-- Restricciones PostgreSQL complementarias para la migración inicial.
-- NO ejecutar este archivo por separado ni sobre una base ya creada.
-- Integrar su contenido en el SQL de la migración inicial después de generar
-- las tablas base con Prisma Migrate.

CREATE EXTENSION IF NOT EXISTS btree_gist;

ALTER TABLE "antecedentes"
  ADD CONSTRAINT "antecedentes_fechas_validas"
  CHECK ("fecha_fin" IS NULL OR "fecha_inicio" IS NULL OR "fecha_fin" >= "fecha_inicio");

ALTER TABLE "coberturas_medicas"
  ADD CONSTRAINT "coberturas_fechas_validas"
  CHECK ("vigente_hasta" IS NULL OR "vigente_hasta" >= "vigente_desde");

CREATE UNIQUE INDEX "coberturas_una_activa_por_paciente"
  ON "coberturas_medicas" ("medico_id", "paciente_id")
  WHERE "activa" = TRUE;

ALTER TABLE "horarios_medicos"
  ADD CONSTRAINT "horarios_intervalo_valido"
  CHECK ("hora_fin" > "hora_inicio");

ALTER TABLE "ausencias_medicas"
  ADD CONSTRAINT "ausencias_intervalo_valido"
  CHECK ("fecha_fin" > "fecha_inicio");

ALTER TABLE "turnos"
  ADD CONSTRAINT "turnos_intervalo_30_minutos"
  CHECK ("fecha_fin" = "fecha_inicio" + INTERVAL '30 minutes');

ALTER TABLE "turnos"
  ADD CONSTRAINT "turnos_sin_superposicion_por_medico"
  EXCLUDE USING gist (
    "medico_id" WITH =,
    tstzrange("fecha_inicio", "fecha_fin", '[)') WITH &&
  )
  WHERE ("estado" <> 'CANCELADO'::"estado_turno");

ALTER TABLE "ausencias_medicas"
  ADD CONSTRAINT "ausencias_sin_superposicion_por_medico"
  EXCLUDE USING gist (
    "medico_id" WITH =,
    tstzrange("fecha_inicio", "fecha_fin", '[)') WITH &&
  );

ALTER TABLE "horarios_medicos"
  ADD CONSTRAINT "horarios_activos_sin_superposicion"
  EXCLUDE USING gist (
    "medico_id" WITH =,
    ("dia_semana"::text) WITH =,
    tsrange(
      TIMESTAMP '2000-01-01' + ("hora_inicio" - TIME '00:00'),
      TIMESTAMP '2000-01-01' + ("hora_fin" - TIME '00:00'),
      '[)'
    ) WITH &&
  )
  WHERE ("activo" = TRUE);

CREATE UNIQUE INDEX "diagnosticos_un_principal_por_consulta"
  ON "diagnosticos_consulta" ("medico_id", "consulta_id")
  WHERE ("principal" = TRUE);

CREATE OR REPLACE FUNCTION "validar_especialidad_extension_clinica"()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
  especialidad_medico "especialidad";
BEGIN
  PERFORM 1
    FROM "consultas"
   WHERE "id" = NEW."consulta_id"
     AND "medico_id" = NEW."medico_id"
   FOR UPDATE;

  SELECT m."especialidad"
    INTO especialidad_medico
    FROM "consultas" c
    JOIN "medicos" m ON m."id" = c."medico_id"
   WHERE c."id" = NEW."consulta_id"
     AND c."medico_id" = NEW."medico_id";

  IF especialidad_medico IS NULL THEN
    RAISE EXCEPTION 'No existe la consulta para el médico indicado';
  END IF;

  IF TG_TABLE_NAME = 'consultas_urologia' THEN
    IF especialidad_medico <> 'UROLOGIA'::"especialidad" THEN
      RAISE EXCEPTION 'La extensión urológica requiere un médico urólogo';
    END IF;
    IF EXISTS (
      SELECT 1 FROM "consultas_reumatologia"
       WHERE "consulta_id" = NEW."consulta_id" AND "medico_id" = NEW."medico_id"
    ) THEN
      RAISE EXCEPTION 'La consulta ya posee una extensión reumatológica';
    END IF;
  ELSE
    IF especialidad_medico <> 'REUMATOLOGIA'::"especialidad" THEN
      RAISE EXCEPTION 'La extensión reumatológica requiere un médico reumatólogo';
    END IF;
    IF EXISTS (
      SELECT 1 FROM "consultas_urologia"
       WHERE "consulta_id" = NEW."consulta_id" AND "medico_id" = NEW."medico_id"
    ) THEN
      RAISE EXCEPTION 'La consulta ya posee una extensión urológica';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER "consultas_urologia_validar_especialidad"
  BEFORE INSERT OR UPDATE OF "consulta_id", "medico_id"
  ON "consultas_urologia"
  FOR EACH ROW EXECUTE FUNCTION "validar_especialidad_extension_clinica"();

CREATE TRIGGER "consultas_reumatologia_validar_especialidad"
  BEFORE INSERT OR UPDATE OF "consulta_id", "medico_id"
  ON "consultas_reumatologia"
  FOR EACH ROW EXECUTE FUNCTION "validar_especialidad_extension_clinica"();

-- Consistencia entre el estado de la consulta y su fecha de finalización.
ALTER TABLE "consultas"
  ADD CONSTRAINT "consultas_estado_finalizacion_consistente"
  CHECK (
    ("estado" = 'BORRADOR'::"estado_consulta" AND "finalizada_en" IS NULL)
    OR
    ("estado" = 'FINALIZADA'::"estado_consulta" AND "finalizada_en" IS NOT NULL)
  );

-- Un evento de auditoría asociado a un usuario también debe identificar
-- al médico al que pertenece ese usuario (la FK compuesta valida la pertenencia).
ALTER TABLE "auditoria"
  ADD CONSTRAINT "auditoria_usuario_requiere_medico"
  CHECK ("usuario_id" IS NULL OR "medico_id" IS NOT NULL);

-- El límite de almacenamiento de la API es 15 MiB; la base también lo garantiza.
ALTER TABLE "documentos_clinicos"
  ADD CONSTRAINT "documentos_tamanio_valido"
  CHECK ("tamanio_bytes" BETWEEN 1 AND 15728640);
