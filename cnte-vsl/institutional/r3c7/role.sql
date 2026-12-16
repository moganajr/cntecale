-- Run only as owner in dedicated synthetic cluster.
CREATE ROLE vsl7_app NOLOGIN;
GRANT USAGE ON SCHEMA vsl7 TO vsl7_app;
GRANT EXECUTE ON FUNCTION vsl7.request(text,text,jsonb) TO vsl7_app;
SET ROLE vsl7_app;
DO $$ BEGIN
 ASSERT NOT has_table_privilege(current_user,'vsl7.evidence','SELECT');
 ASSERT NOT has_table_privilege(current_user,'vsl7.evidence','UPDATE');
 ASSERT NOT has_table_privilege(current_user,'vsl7.audit','DELETE');
 ASSERT vsl7.request('synthetic-qa','dashboard')->>'status'='200';
 RAISE NOTICE 'APP ROLE PASS 4 assertions';
END $$;
RESET ROLE;
