# ApnaKart data model and access map

All data access is performed using Supabase's generated REST interface through `@supabase/supabase-js`. The app does not currently expose a custom HTTP API server.

## Database tables

| Table | Purpose | Intended access |
|---|---|---|
| `profiles` | Common user identity, contact, role, account status | User reads/updates own non-admin profile; admin can read/manage as policies allow |
| `customers` | Customer-specific record created by trigger | Customer owner and admin |
| `sellers` | Seller business details and approval state | Seller owner reads own record; admin reviews/updates approval |
| `products` | Seller catalogue, price, stock, approval status | Public reads approved products; owner/admin manages according to RLS |
| `addresses` | Customer delivery addresses | Customer owner/admin |
| `orders` | Customer order header and total | Customer owner, related seller (read policy), admin |
| `order_items` | Snapshot of ordered product name, quantity, price | Related customer, seller, admin; customer insert policy is defined by migrations |
| `payments` | Payment status/reference | Order owner/admin |
| `wishlists` | Customer saved products | Customer owner/admin |
| `returns` | Return request and status | Customer owner/admin |
| `inventory` | Product inventory quantity | Product seller/admin |

## Authentication flows

- Customer/seller registration: `supabase.auth.signUp()` with metadata. A database trigger creates `profiles`; another trigger creates the matching `customers` or `sellers` row. New sellers are pending.
- Signup OTP: `verifyOtp({ type: 'signup' })`.
- Password login: `signInWithPassword()` followed by role and account-status validation in `src/state/AuthContext.jsx`.
- Email OTP login: `signInWithOtp()` followed by `verifyOtp({ type: 'email' })` and the same role validation.
- Logout: `supabase.auth.signOut()`.
- Session persistence/refresh: Supabase client configuration in `src/lib/supabase.js`.

## Existing frontend database operations

- `src/state/AuthContext.jsx`: profiles, seller status checks, signup/login/OTP/logout.
- `src/state/AppContext.jsx`: creates an order header and its order item rows when checkout is submitted.
- `src/pages/Dashboard.jsx`: admin counts and seller approval, seller product listing, customer order listing, customer order Realtime subscription.

## Role rules

- `customer`: normal shopping account and own orders/profile.
- `seller`: business account; pending until admin approval; approved seller may manage own products subject to RLS.
- `admin`: provision manually by the project owner using `supabase/sql/create_first_admin.sql`. Never allow a public signup form to assign this role.

## Important implementation limitation

The checkout currently records `payment_status = 'pending'`; it is not a real payment gateway. Product catalog currently originates from the frontend JSON catalogue. Seller product CRUD and the remaining admin management screens are not fully connected in the UI. Do not represent those features as live until implemented and tested.
