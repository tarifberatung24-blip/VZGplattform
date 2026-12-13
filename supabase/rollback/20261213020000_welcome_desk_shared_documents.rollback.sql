-- Rollback for 20261213020000_welcome_desk_shared_documents.sql.
-- Drops the share records (who shared, receipt time). The files stay in
-- source_documents and the bucket.
drop table if exists public.welcome_desk_shared_documents;
drop function if exists private.welcome_desk_shared_document_guard();
