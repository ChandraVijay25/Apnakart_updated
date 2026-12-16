# ApnaKart Backend (Supabase)

This folder contains the backend/database code and the complete setup guide for the existing ApnaKart React + Vite application.

## Backend architecture

ApnaKart uses **Supabase as its backend**: PostgreSQL database, Supabase Auth (email/password + email OTP), Row Level Security (RLS), and Realtime order updates. The React app already connects through `src/lib/supabase.js` and reads the public project URL + anon/publishable key from the root `.env` file.

There is intentionally no separate Express server. Adding one would duplicate Supabase Auth/database access and would require deploying and maintaining another server. Never expose a Supabase `service_role` key in browser code.

## Folder contents

- `supabase/migrations/001_initial_schema.sql` — tables, signup triggers, role records, RLS policies.
- `supabase/migrations/002_orders_realtime.sql` — order-item insert policy and Realtime publication.
- `supabase/migrations/003_fix_orders_policy_recursion.sql` — fixes recursive order read policy.
- `supabase/sql/create_first_admin.sql` — safe, manual first-admin promotion template.
- `docs/API-AND-DATA-MAP.md` — tables, access model, and how the frontend uses them.
- `docs/SETUP-WINDOWS.md` — complete Windows setup and run steps.

## Quick setup

1. Create a project at https://supabase.com/ and open its SQL Editor.
2. Run the migration files in numeric order: `001`, `002`, then `003`. Run each file completely.
3. In Supabase → Authentication → Providers → Email, enable Email and Confirm email.
4. In Supabase → Authentication → Email Templates, configure the Confirm signup and Magic Link templates to display `{{ .Token }}` if using 6-digit OTP codes. Configure SMTP for reliable production delivery.
5. In the ApnaKart project root, copy `.env.example` to `.env` and fill in the Supabase Project URL and publishable/anon key.
6. Run `npm install` and `npm run dev` from the project root.
7. Create a normal account through the app, then run the SQL in `supabase/sql/create_first_admin.sql` after replacing the email with the exact verified admin email.

See `docs/SETUP-WINDOWS.md` for the detailed steps and troubleshooting.

## Security notes

- Public signup can create customer or seller accounts only. Admin signup is not exposed in the UI or signup trigger.
- Seller accounts begin as `pending`; an admin must approve them before seller access is granted.
- RLS policies restrict customer data to its owner, seller data to its owner/approved seller workflows, and admin operations to active admin profiles.
- The frontend uses only the anon/publishable key. Keep `service_role` keys, SMTP credentials, and payment-provider secrets out of the frontend and out of Git.
- Payment is currently a demo/pending status. No real card/UPI payment is processed by this project.

## Important current scope

The database schema includes profiles, customers, sellers, products, addresses, orders, order items, payments, wishlists, returns, and inventory. The current frontend connects authentication, seller approval, basic dashboards, and order creation. Some management screens (product create/edit/delete, address book, wishlist persistence, returns, reports, and real payment gateway integration) are not yet implemented in the UI. A database table existing does not mean its UI workflow is complete.
