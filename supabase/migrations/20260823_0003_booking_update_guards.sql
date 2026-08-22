-- Keep booking ownership and audit provenance immutable after creation.
create or replace function public.prevent_booking_request_identity_changes()
returns trigger
language plpgsql
security invoker
set search_path = public
as $$
begin
  if new.id <> old.id
    or new.listing_id is distinct from old.listing_id
    or new.artisan_id <> old.artisan_id
    or new.learner_id <> old.learner_id
    or new.created_by is distinct from old.created_by
    or new.created_at <> old.created_at then
    raise exception 'booking request identity fields are immutable';
  end if;

  return new;
end;
$$;

drop trigger if exists booking_requests_identity_guard on public.booking_requests;
create trigger booking_requests_identity_guard
before update on public.booking_requests
for each row
execute function public.prevent_booking_request_identity_changes();

-- Keep the artisan update policy limited to the request owner and valid workflow fields.
drop policy if exists "booking_requests_update_artisan_status" on public.booking_requests;
create policy "booking_requests_update_artisan_status"
on public.booking_requests
for update
to authenticated
using (auth.uid() = artisan_id)
with check (
  auth.uid() = artisan_id
  and learner_id <> artisan_id
  and status in ('pending', 'accepted', 'declined')
  and updated_by = auth.uid()
);