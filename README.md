# Aria – AI receptionist for Telugu and Hindi businesses

A static website plus Supabase backend. Businesses register, an admin approves them, and approved clients manage their AI receptionist from a dashboard. Live phone calls (Twilio and the voice AI) are not connected yet.

## Project structure

```
index.html              Landing page
css/app.css             Site styles, orb logo, buttons
css/dash.css            Dashboard styles (admin and client)
js/dash.js              Shared dashboard code (auth guard, menu, helpers)
auth/login.html         Create account, Login and Admin login on one page
auth/signup.html        Redirects to login.html#signup
auth/config.js          Supabase URL and anon key (you fill this)
admin/dashboard.html    Admin: Overview, Businesses, All calls
client/dashboard.html   Client: Overview, Receptionist, Call history, My business
supabase-schema.sql     Database tables, RLS policies, helper functions
```

Open the site with a local server (VS Code Live Server). Do not open it with `file://`.

## What is done

- Landing page with the animated Aria orb logo and call demo
- Single auth page: Create account (company, email, phone, password), Login (email, password, access code), Admin login (email, password)
- Admin dashboard: counts, business list with filters, approve / reject / suspend / reactivate, copy access code, assign a receptionist number, all call logs
- Client dashboard: stats, edit receptionist (name, language, greeting, hours, business info, FAQs, on/off), call history with transcript and summary, update phone and description
- Row Level Security so clients see only their own data

## What is not done yet

- Real phone calls (Twilio number, speech to text, AI replies, text to speech)
- Writing real rows into `call_logs` (right now only demo rows you insert by hand)
- Emails (approval email with the access code)
- Forgot password page
- Privacy Policy and Terms pages (footer links are empty)

## How login works

| Who | Steps |
| --- | --- |
| Client signs up | `auth.signUp` creates the login. A `clients` row is inserted with status `pending`. |
| Admin approves | Dashboard sets status `approved` and links `clients.profile_id` to the user's profile. |
| Client logs in | Email and password, then the access code must equal `clients.reg_id`. Pending clients are told they are not approved yet. |
| Admin logs in | Email and password, then `profiles.role` must be `admin`. |

The access code is the `reg_id` (looks like `REG-1A2B3C4D`). The admin copies it from the Businesses page and sends it to the client.

## Supabase setup checklist

Tick these in order.

1. **Create the project** on supabase.com.
2. **Run `supabase-schema.sql`** in the SQL Editor.
3. **Run the profile trigger** (the schema does not create profile rows by itself):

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

4. **Auth settings:** Email provider on, Confirm email off for now, Site URL and Redirect URLs set to your domain and local server address.
5. **Paste keys** into `auth/config.js` (Project URL and anon key only. Never the service_role key).
6. **Create the first admin:** Authentication > Users > Add user (Auto confirm on), then:

```sql
update profiles set role = 'admin' where email = 'you@email.com';
```

7. **Test the flow**
   1. Create account on `auth/login.html#signup` with a test email.
   2. Log in as admin, open Businesses, approve the test business, copy its access code.
   3. Log in as the client with email, password and access code.
   4. Save receptionist settings and check the row in `receptionist_settings`.

## Demo call data (to see the call pages working)

Run in the SQL Editor (it bypasses RLS). Replace the email.

```sql
insert into call_logs (client_id, caller_number, call_status, duration_sec, transcript, summary, is_demo)
select id, '+91 98765 43210', 'answered', 102,
 'Caller: Is the clinic open today?' || E'\n' || 'Aria: Yes, until 7 PM. Shall I book an appointment?',
 'Asked about timings, wants a morning slot tomorrow.', true
from clients where email = 'client@email.com';
```

## Known gaps in the schema

- Clients get default values on signup: `contact_person` = company name, `category` = General, `preferred_language` = both. The admin can see these but cannot edit them yet.
- Admins can only read `call_logs`. Inserts will come from a server function later, not from the browser.
- There is no policy letting a client change their own `status`, which is intentional.

## Next steps (suggested order)

1. Finish the Supabase checklist above and test all three logins.
2. Add an "Application details" view for admins (edit category and language).
3. Add forgot password.
4. Turn Confirm email back on once the flow is stable, and send the approval email with the access code (Supabase Edge Function plus an email service).
5. Build the call pipeline: Twilio number per client (`receptionist_phone`), webhook as a Supabase Edge Function, speech to text, AI reply using the client's `receptionist_settings`, text to speech, and save the result to `call_logs`.
6. Deploy (Netlify, Vercel or Cloudflare Pages) and add the final domain to Supabase Auth URLs.
7. Write the Privacy Policy and Terms pages.
