-- Stage 16 Agent A: files go straight from the browser to storage (Vercel caps a
-- function's request body at 4.5 MB; the limit here is 15 MB), then the server
-- reads the stored bytes and checks their real type before recording a version.
-- A file that fails the check, or was never recorded, is an orphan: its
-- uploader may remove it. A recorded version can never be removed.
create policy student_documents_delete_orphan on storage.objects for delete to authenticated
  using (bucket_id = 'student-documents' and owner_id = (select auth.uid())::text
    and not exists (select 1 from public.student_document_versions v where v.storage_path = objects.name));
