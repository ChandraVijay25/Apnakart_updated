# ApnaKart authentication setup

## Existing project
This remains the original ApnaKart React + Vite storefront. Existing product catalogue, cart, checkout and payment simulation have been left in place. The authentication layer adds `/login`, `/account`, `/seller` and `/admin`.

## 1. Install dependencies
Run from the `ApnaKart` project folder: `npm install`.

## 2. Create Supabase project
Create a Supabase project. In Project Settings → API, copy the Project URL and publishable/anon key. Copy `.env.example` to `.env` in the project root and fill in `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY`. Restart `npm run dev` after editing `.env`. Never put the service-role key in a `VITE_` variable or frontend file.

## 3. Create database
Open Supabase SQL Editor and run `supabase/migrations/001_initial_schema.sql`. Enable email/password under Authentication → Providers → Email. Customer and seller records are created by a database trigger; new sellers start as pending.

## 4. Create the first admin
First create a normal user through Supabase Auth or the app. Then, in SQL Editor as project owner, run: `update public.profiles set role = 'admin' where email = 'your-admin-email@example.com';`. Public admin signup is disabled. Select Admin on `/login` and sign in with this account.

## 5. Run
Run `npm install`, then `npm run dev` from the ApnaKart folder.

## Implementation status
Implemented: Supabase email/password signup/signin, persistent sessions, logout, role selection, role-protected routes, seller pending approval, admin approve/reject seller requests, customer order list, seller product list, admin basic counts and seller request list.

Pending: live checkout-to-Supabase order/payment writes (the existing checkout remains its original local demo flow); seller product create/edit/delete, inventory and order status forms; full admin customer/product/order/payment/returns/reports management; customer address and wishlist screens. No live Supabase connection was tested because project credentials were not supplied. RLS is enabled in the SQL schema; test policies in a staging project before production.

## 6. Gmail OTP verification (customer + seller)
The registration flow now uses Supabase Auth email OTP verification. The code is sent to the email address entered during signup; Gmail addresses receive it in their Gmail inbox. The application does not send mail directly from the browser.

1. In Supabase Dashboard, open **Authentication → Providers → Email** and enable Email provider and **Confirm email**. Keep password sign-in enabled.
2. Open **Authentication → Email Templates → Confirm signup**. Set the subject to `Verify your ApnaKart account` and use this template body (the `{{ .Token }}` variable is the actual one-time code):

   ```html
   <h2>Welcome to ApnaKart!</h2>
   <p>Thank you for creating an account. Enter this verification code in ApnaKart:</p>
   <h1 style="letter-spacing:8px">{{ .Token }}</h1>
   <p>This code is valid for the duration configured in Supabase Auth.</p>
   <p>If you did not request this code, you can ignore this email.</p>
   <p>Team ApnaKart</p>
   ```

3. In **Authentication → Settings** (or the Auth rate/OTP settings for your dashboard version), set the email OTP expiry to **300 seconds / 5 minutes** if that setting is available. Supabase controls actual token expiry; the frontend does not fake an expiry timer.
4. For reliable delivery to real Gmail inboxes, configure a transactional SMTP provider in **Project Settings → Authentication → SMTP Settings**. If using a Google account's SMTP, use a Google App Password (2-Step Verification required), never your normal Gmail password. Store SMTP settings only in Supabase, never in `.env` or React code. Supabase's default mail service is rate-limited and intended for testing.
5. Test with a Gmail address: register a customer at `/login` or a seller at `/seller-auth`, retrieve the code from Gmail (also check Spam), enter the 6 digits, and verify. Seller registration remains pending until an admin approves it.

Resend is rate-limited in the UI to one request per 60 seconds. Supabase Auth also applies its own rate limits. The exact OTP lifetime is configured on the Supabase project, not hard-coded in the browser.

## 7. New in this update: OTP login, logout, order popup
- **Email OTP login**: on `/login` choose the **Email OTP** tab. A 6-digit code is emailed to the Gmail address. In Supabase → Authentication → Email Templates → **Magic Link**, add `<h1>{{ .Token }}</h1>` so the email contains the code (same as the Confirm signup template above).
- **Unverified accounts**: if someone tries a password login before verifying, a fresh signup OTP is sent automatically.
- **Logout**: after login the header shows "Hi, <name>", My Account and a **Logout** button.
- **Orders**: login is required to place an order (guests are sent to `/login` and returned to `/payment`). The order is saved in Supabase (`orders` + `order_items`) and a confirmation popup appears. "My orders" updates live.
- **Run `supabase/migrations/002_orders_realtime.sql`** in the SQL Editor (adds the order_items insert policy and enables realtime on orders).
- Payments are still simulated: `payment_status` is saved as `pending`; no real money is charged.

## Run migration 003 (important)
After 001 and 002, run `supabase/migrations/003_fix_orders_policy_recursion.sql` in the Supabase SQL Editor.
Without it, placing an order fails with "infinite recursion detected in policy for relation orders".

## Backend code and full setup guide
The complete Supabase backend SQL, admin provisioning template, data/access map, and Windows setup instructions are included in the `backend/` folder. Start with `backend/README.md` and follow `backend/docs/SETUP-WINDOWS.md`.
