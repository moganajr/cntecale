BEGIN;
INSERT INTO vsl7.department VALUES ('synthetic-chemistry-department','Chemistry'),('synthetic-physics-department','Physics');
INSERT INTO vsl7.course VALUES ('synthetic-chemistry','synthetic-chemistry-department','quantitative-chemistry'),('synthetic-physics','synthetic-physics-department','physics');
INSERT INTO vsl7.cohort VALUES ('synthetic-chem-a','synthetic-chemistry','2026-T3'),('synthetic-chem-b','synthetic-chemistry','2027-T1'),('synthetic-phys-a','synthetic-physics','2026-T3');
INSERT INTO vsl7.subject VALUES ('synthetic-student-a'),('synthetic-student-b'),('synthetic-lecturer-a'),('synthetic-lecturer-b'),('synthetic-head'),('synthetic-qa'),('synthetic-admin');
INSERT INTO vsl7.enrollment VALUES ('synthetic-chem-a','synthetic-student-a'),('synthetic-chem-b','synthetic-student-b'),('synthetic-phys-a','synthetic-student-b');
INSERT INTO vsl7.grant_scope VALUES ('synthetic-lecturer-a','lecturer','synthetic-chem-a'),('synthetic-lecturer-b','lecturer','synthetic-chem-b'),('synthetic-lecturer-b','lecturer','synthetic-phys-a'),('synthetic-head','head','synthetic-chemistry-department'),('synthetic-qa','qa','synthetic-vsl'),('synthetic-admin','admin','synthetic-vsl');
COMMIT;
