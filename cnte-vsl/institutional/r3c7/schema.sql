-- Apply ONLY to a newly created, isolated synthetic database.
BEGIN;
CREATE SCHEMA vsl7;
REVOKE ALL ON SCHEMA vsl7 FROM PUBLIC;
CREATE DOMAIN vsl7.synthetic_id AS text CHECK (VALUE ~ '^synthetic-[a-z0-9-]{1,100}$');
CREATE TABLE vsl7.department(id vsl7.synthetic_id PRIMARY KEY,name text NOT NULL);
CREATE TABLE vsl7.course(id vsl7.synthetic_id PRIMARY KEY,department vsl7.synthetic_id REFERENCES vsl7.department,lab text NOT NULL);
CREATE TABLE vsl7.cohort(id vsl7.synthetic_id PRIMARY KEY,course vsl7.synthetic_id REFERENCES vsl7.course,term text CHECK(term ~ '^20[0-9]{2}-T[123]$'));
CREATE TABLE vsl7.subject(id vsl7.synthetic_id PRIMARY KEY);
CREATE TABLE vsl7.enrollment(cohort vsl7.synthetic_id REFERENCES vsl7.cohort,student vsl7.synthetic_id REFERENCES vsl7.subject, PRIMARY KEY(cohort,student));
CREATE TABLE vsl7.grant_scope(actor vsl7.synthetic_id REFERENCES vsl7.subject,role text CHECK(role IN ('lecturer','head','qa','admin')),scope vsl7.synthetic_id,PRIMARY KEY(actor,role,scope));
CREATE TABLE vsl7.evidence(id uuid PRIMARY KEY,cohort vsl7.synthetic_id NOT NULL,student vsl7.synthetic_id NOT NULL,reviewer vsl7.synthetic_id REFERENCES vsl7.subject,score numeric CHECK(score BETWEEN 0 AND 100),rubric numeric CHECK(rubric BETWEEN 0 AND 100),approved_at timestamptz NOT NULL,source_hash text NOT NULL CHECK(source_hash ~ '^[a-f0-9]{64}$'),provenance text CHECK(provenance IN ('r3c5','load-fixture')),FOREIGN KEY(cohort,student) REFERENCES vsl7.enrollment);
CREATE TABLE vsl7.schedule(id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,cohort vsl7.synthetic_id REFERENCES vsl7.cohort,starts timestamptz NOT NULL,ends timestamptz NOT NULL,created_by vsl7.synthetic_id REFERENCES vsl7.subject,CHECK(ends>starts AND ends<=starts+interval '8 hours'),UNIQUE(cohort,starts));
CREATE TABLE vsl7.correction(id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,evidence uuid REFERENCES vsl7.evidence,requested_by vsl7.synthetic_id REFERENCES vsl7.subject,reason text NOT NULL CHECK(length(reason) BETWEEN 3 AND 500),state text NOT NULL DEFAULT 'pending' CHECK(state IN ('pending','closed-no-change')),reviewed_by vsl7.synthetic_id REFERENCES vsl7.subject,UNIQUE(evidence));
CREATE TABLE vsl7.audit(id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,at timestamptz NOT NULL DEFAULT clock_timestamp(),actor text NOT NULL,operation text NOT NULL,scope text NOT NULL,result integer NOT NULL);
CREATE INDEX evidence_cohort ON vsl7.evidence(cohort,student);
CREATE INDEX audit_time ON vsl7.audit(at);
CREATE FUNCTION vsl7.permitted(a text,r text,s text) RETURNS boolean LANGUAGE sql STABLE SET search_path=pg_catalog,vsl7 AS $$ SELECT EXISTS(SELECT 1 FROM vsl7.grant_scope WHERE actor=a AND role=r AND scope=s) $$;
-- Trust only the verified server-side RP. Its DB login has EXECUTE only, never table DML.
CREATE FUNCTION vsl7.request(a text,op text,p jsonb DEFAULT '{}'::jsonb) RETURNS jsonb
LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,vsl7 AS $$
DECLARE c text:=p->>'cohort'; d text:=p->>'department'; result jsonb; code integer:=403; eid uuid; starts_at timestamptz; ends_at timestamptz; xid bigint;
BEGIN
 IF a !~ '^synthetic-[a-z0-9-]{1,100}$' OR NOT EXISTS(SELECT 1 FROM vsl7.subject WHERE id=a) THEN
  a:='unknown'; code:=401;
 ELSIF op='dashboard' THEN
  SELECT jsonb_build_object('roles',COALESCE((SELECT jsonb_agg(jsonb_build_object('role',role,'scope',scope) ORDER BY role,scope) FROM vsl7.grant_scope WHERE actor=a),'[]'),
   'cohorts',COALESCE((SELECT jsonb_agg(jsonb_build_object('id',co.id,'course',co.course,'term',co.term,'department',cu.department,
   'enrolled',CASE WHEN vsl7.permitted(a,'lecturer',co.id) OR vsl7.permitted(a,'head',cu.department) OR vsl7.permitted(a,'qa','synthetic-vsl') OR vsl7.permitted(a,'admin','synthetic-vsl') THEN (SELECT count(*) FROM vsl7.enrollment en WHERE en.cohort=co.id) ELSE NULL END,
   'approved',(SELECT count(*) FROM vsl7.evidence ev WHERE ev.cohort=co.id AND (vsl7.permitted(a,'lecturer',co.id) OR vsl7.permitted(a,'head',cu.department) OR vsl7.permitted(a,'qa','synthetic-vsl') OR (ev.student=a))))
   ORDER BY co.id) FROM vsl7.cohort co JOIN vsl7.course cu ON cu.id=co.course WHERE vsl7.permitted(a,'lecturer',co.id) OR vsl7.permitted(a,'head',cu.department) OR vsl7.permitted(a,'qa','synthetic-vsl') OR vsl7.permitted(a,'admin','synthetic-vsl') OR EXISTS(SELECT 1 FROM vsl7.enrollment WHERE cohort=co.id AND student=a)),'[]'),
   'ownEvidence',COALESCE((SELECT jsonb_agg(jsonb_build_object('id',id,'cohort',cohort,'score',score,'rubric',rubric) ORDER BY id) FROM vsl7.evidence WHERE student=a),'[]'),
   'schedule',COALESCE((SELECT jsonb_agg(jsonb_build_object('id',s.id,'cohort',s.cohort,'starts',s.starts,'ends',s.ends) ORDER BY s.starts) FROM vsl7.schedule s JOIN vsl7.cohort co ON co.id=s.cohort JOIN vsl7.course cu ON cu.id=co.course WHERE vsl7.permitted(a,'lecturer',co.id) OR vsl7.permitted(a,'head',cu.department) OR vsl7.permitted(a,'qa','synthetic-vsl') OR vsl7.permitted(a,'admin','synthetic-vsl') OR EXISTS(SELECT 1 FROM vsl7.enrollment WHERE cohort=co.id AND student=a)),'[]'),
   'corrections',COALESCE((SELECT jsonb_agg(jsonb_build_object('id',r.id,'evidence',r.evidence,'cohort',ev.cohort,'state',r.state) ORDER BY r.id) FROM vsl7.correction r JOIN vsl7.evidence ev ON ev.id=r.evidence JOIN vsl7.cohort co ON co.id=ev.cohort JOIN vsl7.course cu ON cu.id=co.course WHERE r.requested_by=a OR vsl7.permitted(a,'lecturer',co.id) OR vsl7.permitted(a,'head',cu.department)),'[]')) INTO result;
  code:=200;
 ELSIF op='cale-preview' AND vsl7.permitted(a,'lecturer',c) THEN
  SELECT jsonb_build_object('schema','cnte-vsl-cale-preview/v1','readOnly',true,'records',COALESCE(jsonb_agg(jsonb_build_object('id',id,'cohort',cohort,'student',student,'score',score,'rubric',rubric,'approvedAt',approved_at) ORDER BY id),'[]')) INTO result FROM vsl7.evidence WHERE cohort=c AND provenance='r3c5' AND NOT EXISTS(SELECT 1 FROM vsl7.correction r WHERE r.evidence=vsl7.evidence.id AND r.state='pending');
  code:=200;
 ELSIF op='cohort-evidence' AND vsl7.permitted(a,'lecturer',c) THEN
  SELECT jsonb_build_object('records',COALESCE(jsonb_agg(jsonb_build_object('id',id,'student',student,'score',score,'rubric',rubric) ORDER BY id),'[]')) INTO result FROM vsl7.evidence WHERE cohort=c; code:=200;
 ELSIF op='schedule' AND (vsl7.permitted(a,'lecturer',c) OR vsl7.permitted(a,'admin','synthetic-vsl')) THEN
  BEGIN
   starts_at:=(p->>'starts')::timestamptz; ends_at:=(p->>'ends')::timestamptz;
   PERFORM 1 FROM vsl7.cohort WHERE id=c FOR UPDATE;
   IF NOT FOUND OR starts_at IS NULL OR ends_at IS NULL OR starts_at>=ends_at OR ends_at>starts_at+interval '8 hours' OR EXISTS(SELECT 1 FROM vsl7.schedule WHERE cohort=c AND starts<ends_at AND ends>starts_at) THEN code:=409;
   ELSE INSERT INTO vsl7.schedule(cohort,starts,ends,created_by) VALUES(c,starts_at,ends_at,a) RETURNING id INTO xid; result:=jsonb_build_object('id',xid); code:=201; END IF;
  EXCEPTION WHEN data_exception OR integrity_constraint_violation THEN code:=400; END;
 ELSIF op='correction-request' THEN
  BEGIN
   eid:=(p->>'evidence')::uuid;
   SELECT cohort INTO c FROM vsl7.evidence WHERE id=eid AND (student=a OR vsl7.permitted(a,'lecturer',cohort));
   IF FOUND THEN INSERT INTO vsl7.correction(evidence,requested_by,reason) VALUES(eid,a,p->>'reason') RETURNING id INTO xid; result:=jsonb_build_object('id',xid); code:=201; END IF;
  EXCEPTION WHEN unique_violation THEN code:=409; WHEN data_exception OR integrity_constraint_violation THEN code:=400; END;
 ELSIF op='correction-close' THEN
  BEGIN
   xid:=(p->>'id')::bigint;
   UPDATE vsl7.correction r SET state='closed-no-change',reviewed_by=a FROM vsl7.evidence ev JOIN vsl7.cohort co ON co.id=ev.cohort JOIN vsl7.course cu ON cu.id=co.course WHERE r.id=xid AND r.evidence=ev.id AND r.state='pending' AND r.requested_by<>a AND vsl7.permitted(a,'head',cu.department);
   IF FOUND THEN code:=200; result:=jsonb_build_object('state','closed-no-change'); END IF;
  EXCEPTION WHEN data_exception THEN code:=400; END;
 END IF;
 INSERT INTO vsl7.audit(actor,operation,scope,result) VALUES(a,CASE WHEN op IN ('dashboard','schedule','cale-preview','cohort-evidence','correction-request','correction-close') THEN op ELSE 'unknown' END,CASE WHEN c ~ '^synthetic-[a-z0-9-]{1,100}$' THEN c ELSE 'synthetic-vsl' END,code);
 RETURN jsonb_build_object('status',code,'synthetic',true,'officialRecords',false,'data',COALESCE(result,jsonb_build_object('error','Request denied or invalid')));
END $$;
REVOKE ALL ON ALL FUNCTIONS IN SCHEMA vsl7 FROM PUBLIC;
REVOKE ALL ON ALL TABLES IN SCHEMA vsl7 FROM PUBLIC;
COMMIT;
