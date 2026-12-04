-- Repair the members.id identity sequence.
--
-- Rows were previously created with explicit ids (or the table was re-seeded
-- without advancing the sequence), so the next auto-generated id collided with
-- an existing row:
--   duplicate key value violates unique constraint "members_pkey"
--
-- Move the sequence past the current maximum id. Safe to run more than once.

select setval(
  pg_get_serial_sequence('public.members', 'id'),
  coalesce((select max(id) from public.members), 0) + 1,
  false
);
