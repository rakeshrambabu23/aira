# Aria – AI receptionist for Telugu and Hindi businesses

A static website plus a Supabase backend. Businesses register, an admin approves them, and approved clients manage their AI receptionist from a dashboard. Live phone calls (Twilio and the voice AI) are not connected yet.

## Current status

| Area | Status |
| --- | --- |
| Landing page, orb logo, call demo | Done |
| Single auth page (Create account, Login, Admin login) | Done, authentication working |
| Supabase project, schema, grants, keys | Done |
| Admin dashboard | Built, test every page |
| Client dashboard | Built, test every page |
| Real phone calls | Not started |
| Emails, forgot password, legal pages | Not started |

## Project structure

```
index.html              Landing page
css/app.css             Site styles, orb logo, buttons
css/dash.css            Dashboard styles (admin and client)
js/dash.js              Shared dashboard code (auth guard, menu, helpers)
auth/login.html         Create account, Login and Admin login on one page
auth/signup.html        Redirects to login.html#signup
auth/config.js          Supabase URL and publishable key
admin/dashboard.html    Admin: Overview, Businesses, All calls
client/dashboard.html   Client: Overview, Receptionist, Call history, My business
supabase-schema.sql     Tables, RLS policies, helper functions
README.md               This file
```

Run the site with a local server (VS Code Live Server). Do not open it with `file://`.

## How login works

| Who | Steps |
| --- | --- |
| Client signs up | `auth.signUp` creates the login and a `clients` row is inserted with status `pending`. |
| Admin approves | The dashboard sets status `approved` and links `clients.profile_id` to the user's profile. |
| Client logs in | Email and password, then the access code must equal `clients.reg_id`. Pending clients are told they are not approved yet. |
| Admin logs in | Email and password, then `profiles.role` must be `admin`. |

The access code is the `reg_id` (for example `REG-1A2B3C4D`). The admin copies it from the Businesses page and sends it to the client.

## Supabase setup (what was needed, in order)

1. Create the project.
2. Run `supabase-schema.sql` in the SQL Editor.
3. Create the profile trigger (the schema does not create profile rows by itself):

```sql
create function handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into profiles (id, email) values (new.id, new.email) on conflict do nothing;
  return new;
end $$;

create trigger on_auth_user_created
after insert on auth.users
for each row execute function handle_new_user();
```

4. Grant table access. New Supabase projects do not give the API roles access to tables created in SQL, which causes `permission denied for table ...`. RLS policies still decide which rows each person sees.

```sql
grant usage on schema public to anon, authenticated;
grant select on profiles to authenticated;
grant select, insert, update, delete on clients, receptionist_settings to authenticated;
grant select on call_logs to authenticated;
grant insert on clients to anon;
grant execute on function is_admin(), my_client_id(), client_update_profile(text,text) to anon, authenticated;
```

5. Auth settings: Email provider on, Confirm email off while testing, Site URL and Redirect URLs set to your domain and local server address.
6. Put the Project URL and publishable key in `auth/config.js`. Never use the secret or service_role key in the website.
7. Create the first admin (Authentication > Users > Add user with Auto confirm on), then:

```sql
insert into profiles (id, email, role)
select id, email, 'admin' from auth.users where email = 'you@email.com'
on conflict (id) do update set role = 'admin';
```

## Test checklist

- [ ] Create account on `auth/login.html#signup`. A `pending` row appears in `clients` and a row in `profiles`.
- [ ] Admin login opens the admin dashboard.
- [ ] Businesses page lists the test business. Approve it and copy the access code.
- [ ] Client login works with email, password and access code.
- [ ] Wrong access code shows "Access code is not correct".
- [ ] Receptionist page saves and the row appears in `receptionist_settings`.
- [ ] My business page updates phone and description.
- [ ] Suspend the client in admin, then confirm they can no longer log in.
- [ ] Insert demo calls (below) and open Call history and All calls.

## Demo call data

Run in the SQL Editor (it bypasses RLS). Replace the email.

```sql
insert into call_logs (client_id, caller_number, call_status, duration_sec, transcript, summary, is_demo)
select id, '+91 98765 43210', 'answered', 102,
 'Caller: Is the clinic open today?' || E'\n' || 'Aria: Yes, until 7 PM. Shall I book an appointment?',
 'Asked about timings, wants a morning slot tomorrow.', true
from clients where email = 'client@email.com';
```

## Known gaps

- Signup only collects company, email, phone and password, so `contact_person` = company name, `category` = General and `preferred_language` = both until edited.
- Admins can only read `call_logs`. Inserts will come from a server function later.
- Clients cannot change their own `status`, which is intentional.
- Confirm email is off for testing and must be turned on before launch.

## Next steps

1. Finish the test checklist above.
2. Admin "application details" view to edit category, language and contact person.
3. Forgot password page.
4. Approval email with the access code (Supabase Edge Function plus an email service), then turn Confirm email on.
5. Privacy Policy and Terms pages (footer links are empty).
6. Call pipeline: Twilio number per client (`receptionist_phone`), webhook as an Edge Function, speech to text for Telugu and Hindi, AI reply from the client's `receptionist_settings`, text to speech, then save to `call_logs`.
7. Deploy (Netlify, Vercel or Cloudflare Pages) and add the final domain to Supabase Auth URLs.
