-- Cancellation and refund states for the booking lifecycle.
alter table public.booking_requests
  drop constraint if exists booking_requests_status_check;

alter table public.booking_requests
  add constraint booking_requests_status_check
  check (status in ('pending', 'accepted', 'declined', 'cancelled', 'refunded'));

-- Learners may cancel their own pending or accepted requests. Artisans may cancel accepted requests.
drop policy if exists "booking_requests_update_learner_cancel" on public.booking_requests;
create policy "booking_requests_update_learner_cancel"
on public.booking_requests
for update
to authenticated
using (auth.uid() = learner_id)
with check (
  auth.uid() = learner_id
  and status in ('cancelled', 'refunded')
  and updated_by = auth.uid()
);
