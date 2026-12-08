import { useQuery } from '@tanstack/react-query';
import { supabase } from '../supaBaseClient';
import { Product } from '../types/products';

export const useSearchProducts = (searchTerm: string, options: { limit?: number } = {}) => {
  const limit = options.limit ?? 60;

  return useQuery({
    queryKey: ['products', 'search', searchTerm, limit],
    queryFn: async () => {
      const raw = searchTerm.trim();
      if (!raw) return [];

      // pass both arguments so PostgREST can't confuse this with the old
      // single-parameter search_products(text) overload
      const { data, error } = await supabase.rpc('search_products', {
        query_text: raw,
        max_rows: limit,
      });

      if (error) throw error;
      return (data ?? []) as Product[];
    },
    enabled: searchTerm.trim().length > 0,
    // the same query is asked for by the search page and the navbar dropdown —
    // keep it warm instead of re-downloading every match on every visit
    staleTime: 5 * 60 * 1000,
    gcTime: 10 * 60 * 1000,
  });
};
