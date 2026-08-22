-- Allow only the assigned artisan to change a request's workflow status.
create policy "booking_requests_update_artisan_status"
on public.booking_requests
for update
using (auth.uid() = artisan_id)
with check (
  auth.uid() = artisan_id
  and learner_id <> artisan_id
  and status in ('pending', 'accepted', 'declined')
  and updated_by = auth.uid()
);
