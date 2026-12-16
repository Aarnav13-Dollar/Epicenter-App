-- Stage 16 Agent A: the server checks an uploaded file's bytes before it is
-- recorded, reading it as the uploader. Until a version row points at it, only
-- the uploader can read it; afterwards can_read_student_document() decides.
create policy student_documents_read_own_orphan on storage.objects for select to authenticated
  using (bucket_id = 'student-documents' and owner_id = (select auth.uid())::text
    and not exists (select 1 from public.student_document_versions v where v.storage_path = objects.name));
