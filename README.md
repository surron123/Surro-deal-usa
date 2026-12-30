# SURON DEAL USA

Responsive storefront starter with USD catalog, cart, order-request form, Supabase database, protected admin access, image uploads and configurable contact details.

## Stack
- Vite + React storefront
- Supabase Postgres database, Auth and Storage
- Cloudflare Pages hosting (static storefront)
- No payment processing is enabled. Orders are requests; staff must confirm availability, delivery and final total.

## 1. Create the database
1. Create a Supabase project at https://supabase.com/dashboard.
2. Choose a US region for the database if most customers are in the United States.
3. Open **SQL Editor** and run all of `supabase/schema.sql`.
4. In **Authentication > Users**, create your administrator account using your own email and a strong unique password.
5. Copy that user's UUID. In SQL Editor run:
   `insert into public.admin_users(user_id) values ('PASTE-USER-UUID');`
6. In **Project Settings > API**, copy the Project URL and the publishable/anon key.

Never put a Supabase `service_role` or secret key in this frontend project.

## 2. Configure the website
1. Copy `.env.example` to `.env`.
2. Set:
   - `VITE_SUPABASE_URL` = your Supabase Project URL
   - `VITE_SUPABASE_ANON_KEY` = your publishable/anon key
3. Install and test locally:
   `npm install`
   `npm run dev`
4. Build:
   `npm run build`
   The production files are created in `dist/`.

## 3. Deploy on Cloudflare Pages
Recommended simple hosting for this Vite storefront:
1. Create a Cloudflare account at https://dash.cloudflare.com/.
2. Push this project to a private GitHub repository, or upload the built `dist` folder using Cloudflare Pages Direct Upload.
3. In Cloudflare Pages create a project. For Git builds use:
   - Build command: `npm run build`
   - Build output directory: `dist`
4. Add the two environment variables from `.env` in **Settings > Environment variables** for Production (and Preview if desired).
5. Deploy. Add your own domain later in Pages > Custom domains.

Cloudflare Pages distributes static assets globally. See official limits/pricing: https://developers.cloudflare.com/pages/platform/limits/ and https://developers.cloudflare.com/pages/functions/pricing/.

## 4. Use the admin panel
1. Open the deployed storefront.
2. Tap **Admin**.
3. Sign in with the Supabase user that you added to `admin_users`.
4. Products tab: add/edit/delete bikes, parts and accessories, upload product images, set prices in USD, stock and publication status.
5. Orders tab: view submitted order requests.
6. Store details tab: add your customer email, phone and WhatsApp number whenever ready.

## 5. Before accepting real orders
- Replace sample catalog photos/text with accurate product listings and images you own or are licensed to use.
- Verify that each model is lawful to sell and ship to the destination state, and confirm road-use classification, age restrictions, safety requirements, warranty and shipping rules.
- Add a privacy policy, terms, returns/refunds, shipping policy, business identity and customer-support contact.
- Configure Supabase Auth email settings and restrict admin account creation. Disable public signups in Supabase Auth settings if not needed.
- Configure backups and upgrade Supabase to a non-pausing production plan before depending on it for live commerce. Free projects can pause after a week of inactivity.
- Add payment integration only after choosing a payment provider and implementing server-side payment creation/webhook verification. Do not collect card details directly in this app.

## Notes
- The site is not deployed automatically by generating this archive. You must connect your own Supabase project and deploy it to obtain a public URL.
- Sample product cards are illustrative. They must be replaced with real inventory, prices and verified product specifications.
- The checkout currently submits an order request only. No payment is taken.
