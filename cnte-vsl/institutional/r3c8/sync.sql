-- Apply ONLY to a fresh R3C8 synthetic database.
BEGIN;
CREATE TABLE vsl7.sync_checkpoint(singleton boolean PRIMARY KEY DEFAULT true CHECK(singleton),created_at bigint,generation bigint NOT NULL DEFAULT -1,seq integer NOT NULL DEFAULT 0,head text NOT NULL DEFAULT repeat('0',64),snapshot_hash text,updated_at timestamptz);
INSERT INTO vsl7.sync_checkpoint DEFAULT VALUES;
CREATE FUNCTION vsl7.sync_approved(p jsonb) RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path=pg_catalog,vsl7 AS $$
DECLARE cp vsl7.sync_checkpoint%ROWTYPE; g bigint; new_seq integer; new_head text; origin bigint; h text; r jsonb; existing vsl7.evidence%ROWTYPE; inserted integer:=0; eid uuid;
BEGIN
 SELECT * INTO cp FROM vsl7.sync_checkpoint WHERE singleton FOR UPDATE;
 IF p->>'synthetic' IS DISTINCT FROM 'true' OR p->>'officialRecords' IS DISTINCT FROM 'false' OR p->>'source' IS DISTINCT FROM 'synthetic-r3c8-pilot' OR jsonb_typeof(p->'records') IS DISTINCT FROM 'array' OR jsonb_typeof(p->'auditHashes') IS DISTINCT FROM 'array' OR jsonb_array_length(p->'records')>1000 OR jsonb_array_length(p->'auditHashes')>10000 THEN RAISE EXCEPTION 'Invalid synthetic projection'; END IF;
 g:=(p->>'generation')::bigint; origin:=(p->>'createdAt')::bigint; h:=p->>'snapshotHash'; new_seq:=jsonb_array_length(p->'auditHashes'); new_head:=CASE WHEN new_seq=0 THEN repeat('0',64) ELSE p->'auditHashes'->>(new_seq-1) END;
 IF g IS NULL OR g<0 OR origin IS NULL OR origin<=0 OR h IS NULL OR h !~ '^[a-f0-9]{64}$' OR new_head !~ '^[a-f0-9]{64}$' OR (cp.created_at IS NOT NULL AND cp.created_at<>origin) OR g<cp.generation OR new_seq<cp.seq OR (cp.seq>0 AND p->'auditHashes'->>(cp.seq-1) IS DISTINCT FROM cp.head) THEN RAISE EXCEPTION 'Snapshot rollback or divergence'; END IF;
 IF g=cp.generation THEN
   IF h<>cp.snapshot_hash OR new_head<>cp.head OR new_seq<>cp.seq THEN RAISE EXCEPTION 'Generation conflict'; END IF;
   RETURN jsonb_build_object('added',0,'generation',g,'replay',true);
 END IF;
 -- All prior data must still exist in the authenticated projection, unchanged.
 IF EXISTS(SELECT 1 FROM vsl7.evidence e WHERE e.provenance='r3c5' AND NOT EXISTS(SELECT 1 FROM jsonb_array_elements(p->'records') q WHERE q->>'id'=e.id::text AND q->>'sourceHash'=e.source_hash)) THEN RAISE EXCEPTION 'Approved evidence missing/changed; reconcile manually'; END IF;
 FOR r IN SELECT value FROM jsonb_array_elements(p->'records') LOOP
  eid:=(r->>'id')::uuid;
  IF NOT vsl7.permitted(r->>'reviewer','lecturer',r->>'cohort') OR NOT EXISTS(SELECT 1 FROM vsl7.enrollment e WHERE e.cohort=r->>'cohort' AND e.student=r->>'student') OR NOT EXISTS(SELECT 1 FROM vsl7.cohort co JOIN vsl7.course c ON c.id=co.course WHERE co.id=r->>'cohort' AND c.lab=r->>'lab') THEN RAISE EXCEPTION 'Scope mismatch'; END IF;
  SELECT * INTO existing FROM vsl7.evidence WHERE id=eid;
  IF FOUND THEN
   IF existing.provenance<>'r3c5' OR existing.source_hash IS DISTINCT FROM r->>'sourceHash' OR existing.cohort IS DISTINCT FROM r->>'cohort' OR existing.student IS DISTINCT FROM r->>'student' OR existing.reviewer IS DISTINCT FROM r->>'reviewer' OR existing.score IS DISTINCT FROM (r->>'score')::numeric OR existing.rubric IS DISTINCT FROM (r->>'rubric')::numeric OR existing.approved_at IS DISTINCT FROM to_timestamp((r->>'at')::numeric/1000) THEN RAISE EXCEPTION 'Approved evidence conflict'; END IF;
  ELSE
   INSERT INTO vsl7.evidence VALUES(eid,r->>'cohort',r->>'student',r->>'reviewer',(r->>'score')::numeric,(r->>'rubric')::numeric,to_timestamp((r->>'at')::numeric/1000),r->>'sourceHash','r3c5');
   inserted:=inserted+1;
  END IF;
 END LOOP;
 UPDATE vsl7.sync_checkpoint SET created_at=origin,generation=g,seq=new_seq,head=new_head,snapshot_hash=h,updated_at=clock_timestamp() WHERE singleton;
 INSERT INTO vsl7.audit(actor,operation,scope,result) VALUES('synthetic-sync-worker','evidence.sync','synthetic-vsl',200);
 RETURN jsonb_build_object('added',inserted,'generation',g,'replay',false);
END $$;
REVOKE ALL ON FUNCTION vsl7.sync_approved(jsonb) FROM PUBLIC;
REVOKE ALL ON TABLE vsl7.sync_checkpoint FROM PUBLIC;
COMMIT;
