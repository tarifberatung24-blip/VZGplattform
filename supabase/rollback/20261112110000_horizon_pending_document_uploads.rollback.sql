-- ROLLBACK for 20261112110000_horizon_pending_document_uploads.sql.
-- Manual, reviewed use only (never part of the migration chain). Run with
-- `psql -v ON_ERROR_STOP=1 --single-transaction -f <this file>`.
--
-- Turn NEXT_PUBLIC_HORIZON_DIRECT_UPLOADS off and redeploy FIRST: the direct
-- transport refuses to issue or finalize uploads without this table.
-- Run the sweeper once before dropping, or expired objects lose their record.
drop table if exists public.pending_document_uploads;
