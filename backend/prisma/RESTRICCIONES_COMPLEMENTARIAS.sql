-- Restricciones PostgreSQL complementarias para la migración inicial.
-- NO ejecutar este archivo por separado ni sobre una base ya creada.
-- Integrar su contenido al final del SQL base generado por Prisma Migrate.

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

-- Un evento asociado a un usuario también debe identificar al médico de ese usuario.
ALTER TABLE "auditoria"
  ADD CONSTRAINT "auditoria_usuario_requiere_medico"
  CHECK ("usuario_id" IS NULL OR "medico_id" IS NOT NULL);

-- El límite de almacenamiento de la API es 15 MiB; la base también lo garantiza.
ALTER TABLE "documentos_clinicos"
  ADD CONSTRAINT "documentos_tamanio_valido"
  CHECK ("tamanio_bytes" BETWEEN 1 AND 15728640);

-- Una consulta finalizada es inmutable. La única transición permitida es
-- BORRADOR -> FINALIZADA, sin modificar ningún dato clínico en esa operación.
CREATE OR REPLACE FUNCTION "proteger_consulta_finalizada"()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'Las consultas clínicas no se eliminan; utilizá una rectificación si corresponde';
  END IF;

  IF OLD."estado" = 'FINALIZADA'::"estado_consulta" THEN
    RAISE EXCEPTION 'Una consulta finalizada es inmutable';
  END IF;

  IF NEW."estado" = 'FINALIZADA'::"estado_consulta" THEN
    IF OLD."estado" <> 'BORRADOR'::"estado_consulta"
       OR OLD."finalizada_en" IS NOT NULL
       OR NEW."finalizada_en" IS NULL
       OR (to_jsonb(NEW) - ARRAY['estado', 'finalizada_en', 'actualizado_en'])
          IS DISTINCT FROM
          (to_jsonb(OLD) - ARRAY['estado', 'finalizada_en', 'actualizado_en']) THEN
      RAISE EXCEPTION 'La finalización solo puede cambiar estado y fecha de finalización';
    END IF;
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER "consultas_proteger_finalizadas"
  BEFORE UPDATE OR DELETE ON "consultas"
  FOR EACH ROW EXECUTE FUNCTION "proteger_consulta_finalizada"();

-- Diagnósticos y extensiones solo se pueden modificar mientras la consulta
-- padre siga en borrador. El bloqueo FOR UPDATE serializa escrituras clínicas
-- frente a la operación concurrente de finalización.
CREATE OR REPLACE FUNCTION "proteger_hijo_consulta_borrador"()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
  consulta_id_objetivo UUID;
  medico_id_objetivo UUID;
  estado_padre "estado_consulta";
BEGIN
  IF TG_OP = 'UPDATE'
     AND (NEW."consulta_id" IS DISTINCT FROM OLD."consulta_id"
       OR NEW."medico_id" IS DISTINCT FROM OLD."medico_id") THEN
    RAISE EXCEPTION 'No se permite reasignar un registro clínico a otra consulta';
  END IF;

  IF TG_OP = 'DELETE' THEN
    consulta_id_objetivo := OLD."consulta_id";
    medico_id_objetivo := OLD."medico_id";
  ELSE
    consulta_id_objetivo := NEW."consulta_id";
    medico_id_objetivo := NEW."medico_id";
  END IF;

  SELECT "estado"
    INTO estado_padre
    FROM "consultas"
   WHERE "id" = consulta_id_objetivo
     AND "medico_id" = medico_id_objetivo
   FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'No existe la consulta clínica asociada';
  END IF;

  IF estado_padre <> 'BORRADOR'::"estado_consulta" THEN
    RAISE EXCEPTION 'No se pueden modificar diagnósticos ni extensiones de una consulta finalizada';
  END IF;

  IF TG_OP = 'DELETE' THEN
    RETURN OLD;
  END IF;
  RETURN NEW;
END;
$$;

CREATE TRIGGER "diagnosticos_proteger_consulta_borrador"
  BEFORE INSERT OR UPDATE OR DELETE ON "diagnosticos_consulta"
  FOR EACH ROW EXECUTE FUNCTION "proteger_hijo_consulta_borrador"();

CREATE TRIGGER "urologia_proteger_consulta_borrador"
  BEFORE INSERT OR UPDATE OR DELETE ON "consultas_urologia"
  FOR EACH ROW EXECUTE FUNCTION "proteger_hijo_consulta_borrador"();

CREATE TRIGGER "reumatologia_proteger_consulta_borrador"
  BEFORE INSERT OR UPDATE OR DELETE ON "consultas_reumatologia"
  FOR EACH ROW EXECUTE FUNCTION "proteger_hijo_consulta_borrador"();

-- Las rectificaciones son adendas: solo se insertan sobre consultas finalizadas
-- y no se editan ni eliminan después.
CREATE OR REPLACE FUNCTION "proteger_rectificacion_consulta"()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
DECLARE
  estado_padre "estado_consulta";
BEGIN
  IF TG_OP <> 'INSERT' THEN
    RAISE EXCEPTION 'Las rectificaciones clínicas son inmutables';
  END IF;

  SELECT "estado"
    INTO estado_padre
    FROM "consultas"
   WHERE "id" = NEW."consulta_id"
     AND "medico_id" = NEW."medico_id"
   FOR UPDATE;

  IF NOT FOUND OR estado_padre <> 'FINALIZADA'::"estado_consulta" THEN
    RAISE EXCEPTION 'Solo se puede rectificar una consulta finalizada';
  END IF;

  RETURN NEW;
END;
$$;

CREATE TRIGGER "rectificaciones_proteger_inmutabilidad"
  BEFORE INSERT OR UPDATE OR DELETE ON "rectificaciones_consulta"
  FOR EACH ROW EXECUTE FUNCTION "proteger_rectificacion_consulta"();

-- La auditoría es un registro append-only.
CREATE OR REPLACE FUNCTION "impedir_mutacion_auditoria"()
RETURNS TRIGGER
LANGUAGE plpgsql
AS $$
BEGIN
  RAISE EXCEPTION 'Los registros de auditoría no se modifican ni eliminan';
END;
$$;

CREATE TRIGGER "auditoria_solo_insercion"
  BEFORE UPDATE OR DELETE ON "auditoria"
  FOR EACH ROW EXECUTE FUNCTION "impedir_mutacion_auditoria"();
