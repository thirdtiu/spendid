create table if not exists profiles (
  viewer_key text primary key,
  display_name text not null,
  monthly_income numeric(14, 2) not null,
  currency char(3) not null,
  spending_threshold_percent numeric(5, 2) not null default 70,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists categories (
  id text primary key,
  viewer_key text not null,
  name text not null,
  created_at timestamptz not null default now(),
  unique (viewer_key, name)
);

create table if not exists transactions (
  id text primary key,
  viewer_key text not null,
  kind text not null check (kind in ('spending', 'income')),
  amount numeric(14, 2) not null check (amount > 0),
  category_id text references categories (id),
  note text not null default '',
  occurred_on date not null,
  created_at timestamptz not null default now()
);

create index if not exists categories_viewer_idx on categories (viewer_key);
create index if not exists transactions_viewer_date_idx on transactions (viewer_key, occurred_on);
