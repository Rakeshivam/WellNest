-- Wellnest Clinical Safety Database Controls
-- 1. Immutability trigger on published CarePlanVersions and child tables
CREATE OR REPLACE FUNCTION prevent_published_snapshot_mutation()
RETURNS TRIGGER AS $$
BEGIN
  IF TG_TABLE_NAME = 'care_plan_versions' THEN
    IF OLD.published_at IS NOT NULL THEN
      RAISE EXCEPTION 'Clinical safety invariant violated: published care_plan_versions row (%) is immutable.', OLD.id;
    END IF;
    IF TG_OP = 'DELETE' THEN
      RETURN OLD;
    END IF;
    RETURN NEW;
  END IF;

  IF EXISTS (
    SELECT 1 FROM care_plan_versions v
    WHERE v.id = OLD.plan_version_id AND v.published_at IS NOT NULL
  ) THEN
    RAISE EXCEPTION 'Clinical safety invariant violated: child clinical record in % belongs to published snapshot (%).', TG_TABLE_NAME, OLD.plan_version_id;
  END IF;

  IF TG_OP = 'DELETE' THEN
    RETURN OLD;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_immutable_care_plan_versions ON care_plan_versions;
CREATE TRIGGER trg_immutable_care_plan_versions
  BEFORE UPDATE OR DELETE ON care_plan_versions
  FOR EACH ROW EXECUTE FUNCTION prevent_published_snapshot_mutation();

DROP TRIGGER IF EXISTS trg_immutable_instructions ON instructions;
CREATE TRIGGER trg_immutable_instructions
  BEFORE UPDATE OR DELETE ON instructions
  FOR EACH ROW EXECUTE FUNCTION prevent_published_snapshot_mutation();

DROP TRIGGER IF EXISTS trg_immutable_warning_signs ON warning_signs;
CREATE TRIGGER trg_immutable_warning_signs
  BEFORE UPDATE OR DELETE ON warning_signs
  FOR EACH ROW EXECUTE FUNCTION prevent_published_snapshot_mutation();

DROP TRIGGER IF EXISTS trg_immutable_follow_ups ON follow_ups;
CREATE TRIGGER trg_immutable_follow_ups
  BEFORE UPDATE OR DELETE ON follow_ups
  FOR EACH ROW EXECUTE FUNCTION prevent_published_snapshot_mutation();

DROP TRIGGER IF EXISTS trg_immutable_medication_statements ON medication_statements;
CREATE TRIGGER trg_immutable_medication_statements
  BEFORE UPDATE OR DELETE ON medication_statements
  FOR EACH ROW EXECUTE FUNCTION prevent_published_snapshot_mutation();

-- 2. Append-only protection on audit_events
CREATE OR REPLACE FUNCTION prevent_audit_ledger_tampering()
RETURNS TRIGGER AS $$
BEGIN
  RAISE EXCEPTION 'Audit ledger is strictly append-only; UPDATE and DELETE are prohibited.';
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trg_append_only_audit_events ON audit_events;
CREATE TRIGGER trg_append_only_audit_events
  BEFORE UPDATE OR DELETE ON audit_events
  FOR EACH ROW EXECUTE FUNCTION prevent_audit_ledger_tampering();

-- 3. Tenant Isolation Row-Level Security (RLS) for hospital-scoped tables
ALTER TABLE care_episodes ENABLE ROW LEVEL SECURITY;
ALTER TABLE care_plans ENABLE ROW LEVEL SECURITY;
ALTER TABLE care_plan_versions ENABLE ROW LEVEL SECURITY;
ALTER TABLE medication_statements ENABLE ROW LEVEL SECURITY;
ALTER TABLE tasks ENABLE ROW LEVEL SECURITY;
ALTER TABLE questions ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_events ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS tenant_isolation_care_episodes ON care_episodes;
CREATE POLICY tenant_isolation_care_episodes ON care_episodes
  USING (facility_id = NULLIF(current_setting('app.current_facility_id', true), '')::uuid);

DROP POLICY IF EXISTS tenant_isolation_care_plans ON care_plans;
CREATE POLICY tenant_isolation_care_plans ON care_plans
  USING (facility_id = NULLIF(current_setting('app.current_facility_id', true), '')::uuid);

DROP POLICY IF EXISTS tenant_isolation_care_plan_versions ON care_plan_versions;
CREATE POLICY tenant_isolation_care_plan_versions ON care_plan_versions
  USING (facility_id = NULLIF(current_setting('app.current_facility_id', true), '')::uuid);

DROP POLICY IF EXISTS tenant_isolation_medication_statements ON medication_statements;
CREATE POLICY tenant_isolation_medication_statements ON medication_statements
  USING (facility_id = NULLIF(current_setting('app.current_facility_id', true), '')::uuid);

DROP POLICY IF EXISTS tenant_isolation_tasks ON tasks;
CREATE POLICY tenant_isolation_tasks ON tasks
  USING (facility_id = NULLIF(current_setting('app.current_facility_id', true), '')::uuid);

DROP POLICY IF EXISTS tenant_isolation_questions ON questions;
CREATE POLICY tenant_isolation_questions ON questions
  USING (facility_id = NULLIF(current_setting('app.current_facility_id', true), '')::uuid);

DROP POLICY IF EXISTS tenant_isolation_audit_events ON audit_events;
CREATE POLICY tenant_isolation_audit_events ON audit_events
  USING (facility_id = NULLIF(current_setting('app.current_facility_id', true), '')::uuid);

-- 4. Owner-Scoped RLS for Self-Entered Personal Routines
ALTER TABLE personal_routine_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE personal_routine_logs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS owner_isolation_personal_items ON personal_routine_items;
CREATE POLICY owner_isolation_personal_items ON personal_routine_items
  USING (owner_user_id = NULLIF(current_setting('app.current_actor_id', true), '')::uuid);

DROP POLICY IF EXISTS owner_isolation_personal_logs ON personal_routine_logs;
CREATE POLICY owner_isolation_personal_logs ON personal_routine_logs
  USING (owner_user_id = NULLIF(current_setting('app.current_actor_id', true), '')::uuid);

ALTER TABLE device_push_tokens ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS owner_isolation_device_push_tokens ON device_push_tokens;
CREATE POLICY owner_isolation_device_push_tokens ON device_push_tokens
  USING (user_id = NULLIF(current_setting('app.current_actor_id', true), '')::uuid);

ALTER TABLE integration_events ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS tenant_isolation_integration_events ON integration_events;
CREATE POLICY tenant_isolation_integration_events ON integration_events
  USING (facility_id = NULLIF(current_setting('app.current_facility_id', true), '')::uuid);
