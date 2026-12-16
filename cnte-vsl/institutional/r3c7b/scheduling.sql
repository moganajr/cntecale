-- Dedicated synthetic R3C7B database only. Apply as owner.
BEGIN;
CREATE TABLE vsl7.facility(id vsl7.synthetic_id PRIMARY KEY);
CREATE TABLE vsl7.cohort_resource(cohort vsl7.synthetic_id PRIMARY KEY REFERENCES vsl7.cohort,facility vsl7.synthetic_id NOT NULL REFERENCES vsl7.facility,lecturer vsl7.synthetic_id NOT NULL REFERENCES vsl7.subject);
INSERT INTO vsl7.facility VALUES ('synthetic-chem-lab'),('synthetic-phys-lab');
INSERT INTO vsl7.cohort_resource VALUES ('synthetic-chem-a','synthetic-chem-lab','synthetic-lecturer-a'),('synthetic-chem-b','synthetic-chem-lab','synthetic-lecturer-b'),('synthetic-phys-a','synthetic-phys-lab','synthetic-lecturer-b');
-- Serialize scheduling across all cohorts using a dedicated transaction advisory lock.
CREATE FUNCTION vsl7.enforce_resources() RETURNS trigger LANGUAGE plpgsql SET search_path=pg_catalog,vsl7 AS $$
DECLARE resource vsl7.cohort_resource%ROWTYPE;
BEGIN
 PERFORM pg_advisory_xact_lock(72007501);
 SELECT * INTO resource FROM vsl7.cohort_resource WHERE cohort=NEW.cohort;
 IF NOT FOUND THEN RAISE EXCEPTION 'Missing synthetic resource assignment' USING ERRCODE='23514'; END IF;
 IF EXISTS(SELECT 1 FROM vsl7.schedule s JOIN vsl7.cohort_resource r ON r.cohort=s.cohort WHERE s.id IS DISTINCT FROM NEW.id AND s.starts<NEW.ends AND s.ends>NEW.starts AND (r.facility=resource.facility OR r.lecturer=resource.lecturer)) THEN
 RAISE EXCEPTION 'Resource conflict' USING ERRCODE='23505';
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER resource_conflict BEFORE INSERT OR UPDATE ON vsl7.schedule FOR EACH ROW EXECUTE FUNCTION vsl7.enforce_resources();
REVOKE ALL ON FUNCTION vsl7.enforce_resources() FROM PUBLIC;
COMMIT;
