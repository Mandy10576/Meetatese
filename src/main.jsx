import React from 'react';
import { createRoot } from 'react-dom/client';
import App from './App.jsx';
import { CartProvider } from './features/cart/CartContext.tsx';
import { AuthProvider } from './features/auth/AuthContext.tsx';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { CatalogProvider } from './features/catalog/CatalogContext.tsx';
import { WishlistProvider } from './features/wishlist/WishlistContext.tsx';
import './styles.css';
import './theme.css';
import './linen.css';
import './auth.css';

const queryClient = new QueryClient({ defaultOptions: { queries: { retry: 2, refetchOnWindowFocus: false } } });

createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <CatalogProvider>
          <CartProvider>
            <WishlistProvider>
              <App />
            </WishlistProvider>
          </CartProvider>
        </CatalogProvider>
      </AuthProvider>
    </QueryClientProvider>
  </React.StrictMode>
);
