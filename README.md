# ApnaKart

ApnaKart is a React + Vite fashion e-commerce project with Supabase authentication and database support.

## Features

- Product browsing, product details, filters, cart, checkout and demo payment flow.
- Customer and seller registration with email OTP verification.
- Sign in with password or passwordless 6-digit email OTP.
- OTP verification and resend cooldown in the authentication screen.
- Persistent Supabase sessions, logout and role-protected customer, seller and admin pages.
- Seller approval workflow and order storage/realtime support through Supabase.
- Responsive storefront with dark-mode toggle.

## Run locally

1. Install Node.js (LTS).
2. Open this project folder in a terminal.
3. Install dependencies:

   ```bash
   npm install
   ```

4. Copy `.env.example` to `.env` and fill in your Supabase project URL and anon/publishable key:

   ```env
   VITE_SUPABASE_URL=https://YOUR_PROJECT_ID.supabase.co
   VITE_SUPABASE_ANON_KEY=YOUR_SUPABASE_PUBLISHABLE_OR_ANON_KEY
   ```

5. Run the SQL migrations in `supabase/migrations/` in numeric order in the Supabase SQL Editor.
6. In Supabase Authentication, enable the Email provider and **Confirm email**. Configure the Confirm Signup and Magic Link templates to display `{{ .Token }}` so users receive a six-digit code.
7. Start the app:

   ```bash
   npm run dev
   ```

8. Open the local URL printed by Vite (normally `http://localhost:5173`).

## OTP notes

- Signup sends an email verification OTP. Customers can continue after verification; new seller accounts remain pending admin approval.
- Login supports both password and email OTP.
- OTP delivery is handled by Supabase Auth, not directly by the React app. Configure a custom SMTP provider in Supabase for reliable production email delivery.
- OTP expiry and provider rate limits are controlled by Supabase project settings.
- Do not put a Supabase service-role key, SMTP password, or payment secret in frontend environment variables.

See `README-AUTH-SETUP.md` and `backend/docs/SETUP-WINDOWS.md` for the detailed Supabase and Windows setup instructions.

## Build

```bash
npm run build
npm run preview
```

A live Supabase build/login test requires valid project credentials in `.env`; none are included in this source archive.
