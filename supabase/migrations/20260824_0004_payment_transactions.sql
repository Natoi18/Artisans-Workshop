-- Server-verified Pi payment records. Client code never inserts or updates these rows directly.
create table if not exists public.payment_transactions (
  id uuid primary key default gen_random_uuid(),
  booking_request_id uuid not null unique references public.booking_requests(id) on delete restrict,
  learner_id uuid not null references auth.users(id) on delete restrict,
  artisan_id uuid not null references auth.users(id) on delete restrict,
  pi_payment_id text not null unique,
  pi_transaction_id text unique,
  amount_pi numeric(10, 2) not null check (amount_pi > 0),
  platform_fee_pi numeric(10, 2) not null check (platform_fee_pi >= 0),
  status text not null default 'approved' check (status in ('approved', 'completed', 'failed', 'refunded')),
  created_at timestamptz not null default now(),
  completed_at timestamptz,
  created_by uuid not null references auth.users(id),
  updated_at timestamptz not null default now(),
  updated_by uuid not null references auth.users(id)
);

alter table public.payment_transactions enable row level security;

create policy "payment_transactions_select_participant"
on public.payment_transactions
for select
to authenticated
using (auth.uid() = learner_id or auth.uid() = artisan_id);

create index if not exists payment_transactions_learner_id_idx on public.payment_transactions (learner_id);
create index if not exists payment_transactions_artisan_id_idx on public.payment_transactions (artisan_id);
create index if not exists payment_transactions_status_idx on public.payment_transactions (status);

comment on table public.payment_transactions is 'Pi payments written only by trusted server routes after provider verification.';
