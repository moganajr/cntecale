\set ON_ERROR_STOP on
DO $$
DECLARE a text:='synthetic-lecturer-a'; b text:='synthetic-lecturer-b'; student text:='synthetic-student-a'; c text:='synthetic-chem-a'; head text:='synthetic-head'; qa text:='synthetic-qa'; admin text:='synthetic-admin'; e uuid; r jsonb; rid text; n int:=0;
BEGIN
 SELECT id INTO STRICT e FROM vsl7.evidence WHERE provenance='r3c5';
 r:=vsl7.request(a,'dashboard'); ASSERT r->>'status'='200' AND jsonb_array_length(r#>'{data,cohorts}')=1; n:=n+1;
 r:=vsl7.request(head,'dashboard'); ASSERT jsonb_array_length(r#>'{data,cohorts}')=2; n:=n+1;
 r:=vsl7.request(qa,'dashboard'); ASSERT jsonb_array_length(r#>'{data,cohorts}')=3; n:=n+1;
 r:=vsl7.request(admin,'dashboard'); ASSERT jsonb_array_length(r#>'{data,cohorts}')=3; n:=n+1;
 r:=vsl7.request(student,'dashboard'); ASSERT jsonb_array_length(r#>'{data,ownEvidence}')=1 AND r#>'{data,cohorts,0,enrolled}'='null'::jsonb; n:=n+1;
 r:=vsl7.request(a,'cale-preview',jsonb_build_object('cohort',c)); ASSERT r->>'status'='200' AND (r#>>'{data,records,0,score}')::numeric=100 AND r#>>'{data,readOnly}'='true'; n:=n+1;
 ASSERT vsl7.request(b,'cale-preview',jsonb_build_object('cohort',c))->>'status'='403'; n:=n+1;
 ASSERT vsl7.request(qa,'cohort-evidence',jsonb_build_object('cohort',c))->>'status'='403'; n:=n+1;
 ASSERT vsl7.request('official-user','dashboard')->>'status'='401'; n:=n+1;
 ASSERT vsl7.request(a,'official-write',jsonb_build_object('cohort',c))->>'status'='403'; n:=n+1;
 r:=vsl7.request(a,'schedule',jsonb_build_object('cohort',c,'starts','2027-01-06T09:00:00Z','ends','2027-01-06T10:00:00Z')); ASSERT r->>'status'='201'; n:=n+1;
 ASSERT vsl7.request(a,'schedule',jsonb_build_object('cohort',c,'starts','2027-01-06T09:30:00Z','ends','2027-01-06T10:30:00Z'))->>'status'='409'; n:=n+1;
 ASSERT vsl7.request(student,'schedule',jsonb_build_object('cohort',c,'starts','2027-01-07T09:00:00Z','ends','2027-01-07T10:00:00Z'))->>'status'='403'; n:=n+1;
 ASSERT vsl7.request(b,'correction-request',jsonb_build_object('evidence',e,'reason','Synthetic check'))->>'status'='403'; n:=n+1;
 r:=vsl7.request(student,'correction-request',jsonb_build_object('evidence',e,'reason','Synthetic check')); ASSERT r->>'status'='201'; rid:=r#>>'{data,id}'; n:=n+1;
 r:=vsl7.request(a,'cale-preview',jsonb_build_object('cohort',c)); ASSERT jsonb_array_length(r#>'{data,records}')=0; n:=n+1;
 ASSERT vsl7.request(a,'correction-close',jsonb_build_object('id',rid))->>'status'='403'; n:=n+1;
 ASSERT vsl7.request(head,'correction-close',jsonb_build_object('id',rid))->>'status'='200'; n:=n+1;
 r:=vsl7.request(a,'cale-preview',jsonb_build_object('cohort',c)); ASSERT jsonb_array_length(r#>'{data,records}')=1; n:=n+1;
 ASSERT (SELECT score FROM vsl7.evidence WHERE id=e)=100; n:=n+1;
 ASSERT (SELECT count(*) FROM vsl7.audit WHERE result=403)>=6; n:=n+1;
 RAISE NOTICE 'R3C7 PostgreSQL PASS % assertions',n;
END $$;
