-- ReceptionAI schema (simplified). Run in Supabase SQL editor.
create table profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  email text not null,
  role text not null default 'client' check (role in ('client','admin')),
  created_at timestamptz default now()
);

create table clients (
  id uuid primary key default gen_random_uuid(),
  reg_id text unique not null default 'REG-' || upper(substr(md5(random()::text),1,8)),
  profile_id uuid unique references profiles(id) on delete set null,
  business_name text not null,
  contact_person text not null,
  email text not null unique,
  phone text not null,
  category text not null,
  country text not null default 'India',
  preferred_language text not null check (preferred_language in ('telugu','hindi','both')),
  description text,
  extra_info text,
  status text not null default 'pending' check (status in ('pending','approved','rejected','suspended')),
  receptionist_phone text,            -- number assigned by admin (Twilio later)
  created_at timestamptz default now(),
  updated_at timestamptz default now()
);

create table receptionist_settings (
  id uuid primary key default gen_random_uuid(),
  client_id uuid unique not null references clients(id) on delete cascade,
  receptionist_name text default 'Asha',
  welcome_message text default 'Namaste, how can I help you?',
  language text default 'telugu',
  voice_id text,
  business_info text,
  faqs jsonb default '[]',
  hours text,
  is_active boolean default false
);

create table call_logs (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references clients(id) on delete cascade,
  caller_number text,
  call_status text check (call_status in ('answered','missed','failed')),
  duration_sec int default 0,
  transcript text,
  summary text,
  is_demo boolean default false,
  created_at timestamptz default now()
);
create index on call_logs (client_id, created_at desc);
create index on clients (status);

-- Admin check: role lives in our table, not user-editable metadata
create function is_admin() returns boolean language sql security definer stable as
$$ select exists (select 1 from profiles where id = auth.uid() and role = 'admin') $$;

create function my_client_id() returns uuid language sql security definer stable as
$$ select id from clients where profile_id = auth.uid() and status = 'approved' $$;

alter table profiles enable row level security;
alter table clients enable row level security;
alter table receptionist_settings enable row level security;
alter table call_logs enable row level security;

create policy "own profile" on profiles for select using (id = auth.uid() or is_admin());

-- public signup: anyone may submit a PENDING application, nothing else
create policy "public signup" on clients for insert to anon, authenticated
  with check (status = 'pending' and profile_id is null);
create policy "admin all clients" on clients for all using (is_admin()) with check (is_admin());
create policy "client reads own" on clients for select using (id = my_client_id());

create policy "admin all settings" on receptionist_settings for all using (is_admin()) with check (is_admin());
create policy "client own settings" on receptionist_settings for all
  using (client_id = my_client_id()) with check (client_id = my_client_id());

create policy "admin all calls" on call_logs for select using (is_admin());
create policy "client own calls" on call_logs for select using (client_id = my_client_id());

-- Clients may update only profile-type fields, never status
create function client_update_profile(p_phone text, p_description text)
returns void language sql security definer as
$$ update clients set phone = p_phone, description = p_description, updated_at = now()
   where id = my_client_id() $$;

-- After running: sign up your own user in Supabase Auth, then:
-- insert into profiles (id,email,role) values ('<your-auth-uid>','you@email.com','admin');
