import { createContext, useContext, useMemo, type ReactNode } from 'react';
import { useQuery } from '@tanstack/react-query';
import { supabase } from '../../lib/supabase/client';
import { fetchCatalog } from './api';
import { sampleProducts } from './samples';
import type { StoreProduct } from './types';

interface CatalogValue {
  products: StoreProduct[];
  loading: boolean;
  failed: boolean;
  isSample: boolean;
  retry: () => void;
}

const CatalogContext = createContext<CatalogValue | null>(null);

export function useCatalog(): CatalogValue {
  const value = useContext(CatalogContext);
  if (!value) throw new Error('useCatalog must be used inside <CatalogProvider>');
  return value;
}

export const CATALOG_KEY = ['catalog'] as const;

export function CatalogProvider({ children }: { children: ReactNode }) {
  const query = useQuery({ queryKey: CATALOG_KEY, queryFn: fetchCatalog, enabled: Boolean(supabase), staleTime: 60_000 });
  const { data, isPending, isError, refetch } = query;

  const value = useMemo<CatalogValue>(() => {
    // Samples only when there is nothing real to show: never to hide a loading error.
    const isSample = !supabase || (data !== undefined && data.length === 0);
    return {
      products: isSample ? sampleProducts : data ?? [],
      loading: Boolean(supabase) && isPending,
      failed: isError && data === undefined,
      isSample,
      retry: () => void refetch(),
    };
  }, [data, isPending, isError, refetch]);

  return <CatalogContext.Provider value={value}>{children}</CatalogContext.Provider>;
}

/** Shows a loading or error screen until products are ready. */
export function CatalogGate({ children }: { children: ReactNode }) {
  const { loading, failed, retry } = useCatalog();
  if (loading) {
    return (
      <div className="wrap auth" aria-busy="true">
        <span className="spinner" role="status" aria-label="Loading products" />
      </div>
    );
  }
  if (failed) {
    return (
      <div className="wrap empty center">
        <p className="serif">We couldn’t load the collection.</p>
        <button className="btn btn-primary" onClick={retry}>Try again</button>
      </div>
    );
  }
  return <>{children}</>;
}
