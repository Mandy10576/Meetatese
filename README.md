# Meet at Ease — storefront frontend

React + Vite. `npm install && npm run dev`.

- Routes (hash-based): `/`, `/shop`, `/product/:slug`, `/fabric`
- Data: `src/data/products.js` (8 shirts, per-colour/size stock)
- Cart state + discount codes (`LINEN10`, `WELCOME10`, `EASE15`): `src/context/CartContext.jsx`
- Images are procedural SVG placeholders (`src/components/ProductImage.jsx`); swap for real photography.
  Hero photo: set `HERO_IMAGE` in `src/pages/Home.jsx`.
# Meetatese

## Accounts (Supabase Auth)

1. Copy `.env.example` to `.env.local` and fill in the project URL and publishable key.
   Add the same two variables in Vercel, then redeploy.
2. Supabase dashboard, Authentication: set the Site URL to the live address and add
   `<live address>/**` and `http://localhost:5173/**` to the redirect URLs.
3. Make the first admin in the SQL Editor:
   `insert into public.user_roles (user_id, role) select id, 'admin' from public.profiles where email = '<email>';`

Checks: `npm run typecheck`, `npm run build`, `npx supabase test db`.
