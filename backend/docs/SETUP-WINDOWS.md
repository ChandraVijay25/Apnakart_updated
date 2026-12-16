# ApnaKart backend setup — Windows (step by step)

## A. Requirements

1. Install Node.js LTS (includes npm).
2. Install VS Code (recommended).
3. Extract the ApnaKart ZIP to a normal writable folder, for example `C:\Projects\ApnaKart`.
4. Create a Supabase account and project at https://supabase.com/.

## B. Create the database

1. Open the Supabase project dashboard.
2. Open **SQL Editor** → **New query**.
3. Open `backend/supabase/migrations/001_initial_schema.sql` in VS Code, copy all SQL, paste into SQL Editor, and click **Run**.
4. Repeat for `002_orders_realtime.sql`.
5. Repeat for `003_fix_orders_policy_recursion.sql`.
6. Confirm the tables exist under **Table Editor**. Do not run the migrations out of order.

## C. Configure email OTP

1. Go to **Authentication → Providers → Email** and enable Email/password and Confirm email.
2. Under **Authentication → Email Templates**, make sure the Confirm signup template includes `{{ .Token }}` for the six-digit code.
3. Configure the Magic Link template to include `{{ .Token }}` too if using Email OTP login.
4. For production, configure a trusted SMTP provider in Supabase. Never place SMTP passwords in React or `.env`.

## D. Connect the React application

1. In Supabase, open **Project Settings → API**.
2. Copy the Project URL and the publishable/anon key. Do not copy the `service_role` secret.
3. In the extracted project root, duplicate `.env.example` and rename the copy to `.env`.
4. Set these values in `.env`:

```env
VITE_SUPABASE_URL=https://YOUR_PROJECT_ID.supabase.co
VITE_SUPABASE_ANON_KEY=YOUR_SUPABASE_PUBLISHABLE_OR_ANON_KEY
```

5. Save the file. Restart Vite whenever `.env` changes.

## E. Install and start

Open PowerShell in the project root (the folder containing `package.json`) and run:

```powershell
npm install
npm run dev
```

Open the local URL printed by Vite, usually `http://localhost:5173`.

## F. Create the first admin account

1. Register a normal account through the application using the admin's intended email.
2. Verify the email OTP.
3. In Supabase SQL Editor, open `backend/supabase/sql/create_first_admin.sql`.
4. Replace `replace-with-admin-email@example.com` in both places with the exact verified email.
5. Run the SQL. Confirm the returned row has `role = admin` and `account_status = active`.
6. Sign out and sign in again using the Admin role on `/login`.

Do not create an admin by editing browser data or by changing signup metadata; the database trigger deliberately prevents public admin registration.

## G. Test the main flows

- Customer: register → verify OTP → login → add item to cart → checkout → confirm order appears in My Orders.
- Seller: register with business details → verify OTP → confirm seller is pending → admin approves → seller logs in and opens dashboard.
- Admin: sign in → view counts and seller requests → approve/reject a seller.
- Logout and reload: verify the session is cleared and protected pages redirect to login.

## Troubleshooting

- **Supabase not configured:** check that `.env` is in the same folder as `package.json`, variable names are exact, and Vite was restarted.
- **Invalid API key / URL:** use the Project URL and publishable/anon key from the same Supabase project. Never use the service-role key.
- **No OTP email:** check Spam, Auth email templates, Confirm email, SMTP configuration, and Supabase email rate limits.
- **Seller pending:** expected until an admin approves the seller record.
- **Infinite recursion policy error:** ensure migration `003_fix_orders_policy_recursion.sql` has been run after `001` and `002`.
- **Order write fails:** inspect the exact Supabase error in the browser console and confirm all migrations ran in order. Payment is simulated and remains pending.

## Production checklist

- Configure production SMTP and a custom email sender domain.
- Review RLS policies in a staging project and test customer/seller/admin access with separate accounts.
- Add a real payment gateway using server-side/Edge Function secret storage and verified webhooks before accepting real payments.
- Add server-side order validation and stock reservation before production launch.
- Configure backups, monitoring, rate limits, and privacy/legal pages.
