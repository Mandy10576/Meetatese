# Meet at Ease — storefront frontend

React + Vite. `npm install && npm run dev`.

- Routes (hash-based): `/`, `/shop`, `/product/:slug`, `/fabric`
- Data: `src/data/products.js` (8 shirts, per-colour/size stock)
- Cart state + discount codes (`LINEN10`, `WELCOME10`, `EASE15`): `src/context/CartContext.jsx`
- Images are procedural SVG placeholders (`src/components/ProductImage.jsx`); swap for real photography.
  Hero photo: set `HERO_IMAGE` in `src/pages/Home.jsx`.
# Meetatese
