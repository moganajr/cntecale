\set ON_ERROR_STOP on
-- Roll back test schedules, preserve original approved synthetic assessment.
BEGIN;
DO $$
DECLARE x text:='synthetic-admin'; n int:=0;
BEGIN
 ASSERT vsl7.request(x,'schedule','{"cohort":"synthetic-chem-b","starts":"2027-02-01T09:30:00Z","ends":"2027-02-01T10:30:00Z"}')->>'status'='400'; n:=n+1;
 ASSERT vsl7.request(x,'schedule','{"cohort":"synthetic-chem-b","starts":"2027-02-01T10:00:00Z","ends":"2027-02-01T11:00:00Z"}')->>'status'='201'; n:=n+1;
 ASSERT vsl7.request(x,'schedule','{"cohort":"synthetic-phys-a","starts":"2027-02-01T10:15:00Z","ends":"2027-02-01T10:30:00Z"}')->>'status'='400'; n:=n+1;
 ASSERT vsl7.request(x,'schedule','{"cohort":"synthetic-phys-a","starts":"2027-02-01T11:00:00Z","ends":"2027-02-01T12:00:00Z"}')->>'status'='201'; n:=n+1;
 ASSERT (SELECT count(*) FROM vsl7.schedule)=3; n:=n+1;
 RAISE NOTICE 'R3C7B shared facility/instructor PASS % assertions',n;
END $$;
ROLLBACK;
