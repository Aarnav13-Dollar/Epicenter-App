-- Stage 16 Agent C: the 24-hour undo window is measured from assigned_at, so no
-- signed-in user may change who assigned a batch, when, or to whom. Only the columns
-- the two functions (0066) write stay updatable. The same for a student's request:
-- staff may only decide it (status, draft link, who and when), never rewrite the goal.
revoke update on public.roadmap_assignments from authenticated, anon;
grant update (task_count, undone_at, undone_by, undo_result) on public.roadmap_assignments to authenticated;
revoke update on public.roadmap_requests from authenticated, anon;
grant update (status, draft_id, task_count, decided_by, decided_at) on public.roadmap_requests to authenticated;
