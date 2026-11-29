-- Work crew / company enquiries from /contractors, /contractors/<area> and contractor-friendly listing pages.
-- Written only by the bookhomes-messages Edge Function (action crew_enquiry, service connection).
-- When a home is chosen the enquiry also goes into that host's messages (thread_id); "Any home" goes to cs@zugati.co.uk only.
-- Admins read the list through the function (action admin_enquiries). Nothing here is public. Additive only.

create table if not exists bookhomes.crew_enquiries (
  id uuid primary key default gen_random_uuid(),
  name text not null check (length(name) between 1 and 120),
  company text check (company is null or length(company) <= 120),
  email text not null check (length(email) between 3 and 254),
  phone text check (phone is null or length(phone) <= 30),          -- never shown publicly or to hosts
  crew_size integer not null check (crew_size between 1 and 50),
  check_in date not null,
  check_out date not null,
  listing_id bigint references bookhomes.listings(id) on delete set null,  -- null = "Any home"
  thread_id uuid references bookhomes.threads(id) on delete set null,
  message text check (message is null or length(message) <= 2000),
  page text check (page is null or length(page) <= 200),
  notified jsonb not null default '{}'::jsonb,
  status text not null default 'new' check (status in ('new', 'handled', 'spam')),
  is_test boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists crew_enquiries_created_idx on bookhomes.crew_enquiries (created_at desc);

alter table bookhomes.crew_enquiries enable row level security;
revoke all on bookhomes.crew_enquiries from anon, authenticated;
