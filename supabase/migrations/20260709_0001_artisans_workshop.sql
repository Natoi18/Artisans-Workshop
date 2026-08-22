create extension if not exists pgcrypto;

create table if not exists public.workshop_listings (
  id uuid primary key default gen_random_uuid(),
  artisan_id uuid not null references auth.users(id) on delete cascade,
  artisan_name text not null,
  title text not null,
  craft text not null,
  description text not null default '',
  starts_at timestamptz not null,
  duration_minutes integer not null check (duration_minutes > 0),
  price_pi numeric(10,2) not null check (price_pi >= 0),
  status text not null default 'draft' check (status in ('draft', 'published', 'archived')),
  created_at timestamptz not null default now(),
  created_by uuid references auth.users(id),
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users(id)
);

create table if not exists public.booking_requests (
  id uuid primary key default gen_random_uuid(),
  listing_id uuid references public.workshop_listings(id) on delete cascade,
  artisan_id uuid not null references auth.users(id) on delete cascade,
  artisan_name text not null,
  learner_id uuid not null references auth.users(id) on delete cascade,
  lesson_title text not null,
  scheduled_for timestamptz not null,
  notes text not null default '',
  status text not null default 'pending' check (status in ('pending', 'accepted', 'declined')),
  created_at timestamptz not null default now(),
  created_by uuid references auth.users(id),
  updated_at timestamptz not null default now(),
  updated_by uuid references auth.users(id)
);

alter table public.booking_requests
  add column if not exists artisan_name text not null default '';

alter table public.booking_requests
  alter column listing_id drop not null;

alter table public.workshop_listings enable row level security;
alter table public.booking_requests enable row level security;

-- Public can read published listings, while artisans retain access to their own drafts and published rows.
create policy "workshop_listings_select"
on public.workshop_listings
for select
using (auth.uid() = artisan_id or status = 'published');

-- Only the authenticated artisan can create their own listing record.
create policy "workshop_listings_insert"
on public.workshop_listings
for insert
with check (auth.uid() = artisan_id and created_by = auth.uid());

-- Booking requests are owned by the learner who submits them and must match a published listing.
create policy "booking_requests_select"
on public.booking_requests
for select
using (auth.uid() = artisan_id or auth.uid() = learner_id);

create policy "booking_requests_insert"
on public.booking_requests
for insert
with check (
  auth.uid() = learner_id
  and learner_id <> artisan_id
  and created_by = auth.uid()
  and (
    listing_id is null
    or exists (
      select 1
      from public.workshop_listings as workshop_listing
      where workshop_listing.id = listing_id
        and workshop_listing.artisan_id = artisan_id
        and workshop_listing.status = 'published'
    )
  )
);

create index if not exists workshop_listings_artisan_id_idx on public.workshop_listings (artisan_id);
create index if not exists workshop_listings_status_idx on public.workshop_listings (status);
create index if not exists booking_requests_artisan_id_idx on public.booking_requests (artisan_id);
create index if not exists booking_requests_learner_id_idx on public.booking_requests (learner_id);
create index if not exists booking_requests_listing_id_idx on public.booking_requests (listing_id);
create index if not exists booking_requests_status_idx on public.booking_requests (status);

comment on table public.workshop_listings is 'Artisan-authored listings for live lessons and workshops.';
comment on table public.booking_requests is 'Learner-submitted booking requests for an artisan listing.';
