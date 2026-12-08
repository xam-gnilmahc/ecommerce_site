import { useQuery } from '@tanstack/react-query';
import { supabase } from '../supaBaseClient';
import { Product } from '../types/products';

type UseProductsOptions = {
  // keep the query idle until the UI that needs it is actually on screen
  enabled?: boolean;
  // stop paging once this many rows are in — the search modal only shows a handful
  limit?: number;
};

export const useProducts = (brand = 'Apple', options: UseProductsOptions = {}) => {
  const { enabled = true, limit } = options;

  return useQuery({
    queryKey: ['products', brand, limit ?? 'all'],
    enabled,
    queryFn: async () => {
      let allProducts: Product[] = [];
      const batchSize = limit ? Math.min(1000, limit) : 1000;
      let start = 0;
      let hasMore = true;

      while (hasMore && (!limit || allProducts.length < limit)) {
        const { data, error } = await supabase
          .from('products')
          .select('*', { count: 'exact' })
          .eq('brand', brand)
          .range(start, start + batchSize - 1);

        if (error) throw error;

        if (data && data.length > 0) {
          allProducts = allProducts.concat(data);
          start += batchSize;
          if (data.length < batchSize) hasMore = false;
        } else {
          hasMore = false;
        }
      }
      return allProducts;
    },
  });
};

export const useProduct = (id: string | undefined) => {
  return useQuery({
    queryKey: ['product', id],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('products')
        .select(
          `
          *,
          product_items(id, size, sku_number, color),
          product_images(id, image_url, is_primary),
          product_reviews(
            id, user_id, picture, comment, rating, created_at,
            users(id, name, email, profile)
          )
        `
        )
        .eq('id', id)
        .single();
      if (error) throw error;
      return data;
    },
    enabled: !!id,
  });
};

export const useBestSellingProducts = () => {
  return useQuery({
    queryKey: ['products', 'best-selling'],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('best_selling_product')
        .select(`*, products:product_id (*)`);
      if (error) throw error;
      return data;
    },
  });
};

export const useRecentlyViewedProducts = (
  productIds: string[] | undefined,
  options: UseProductsOptions = {}
) => {
  return useQuery({
    queryKey: ['products', 'recently-viewed', productIds],
    queryFn: async () => {
      if (!productIds || productIds.length === 0) return [];
      const numericIds = productIds.map(Number).filter((id) => !isNaN(id));
      if (numericIds.length === 0) return [];
      const { data, error } = await supabase.from('products').select('*').in('id', numericIds);
      if (error) throw error;
      const reversed = [...numericIds].reverse();
      return reversed.map((id) => data.find((p) => p.id === id)).filter(Boolean);
    },
    enabled: !!productIds && productIds.length > 0 && options.enabled !== false,
  });
};

export const useProductInventory = (productId: string | undefined) => {
  return useQuery({
    queryKey: ['inventory', productId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('inventory')
        .select('stock_quantity')
        .eq('product_id', productId)
        .single();
      if (error || !data) return 0;
      return data.stock_quantity;
    },
    enabled: !!productId,
  });
};

export const useProductsInventory = (productIds: string[]) => {
  return useQuery({
    queryKey: ['inventory', 'batch', productIds],
    queryFn: async () => {
      if (productIds.length === 0) return {};
      const { data, error } = await supabase
        .from('inventory')
        .select('product_id, stock_quantity')
        .in('product_id', productIds);
      if (error || !data) return {};
      const map: Record<string, number> = {};
      data.forEach((d) => {
        map[d.product_id] = d.stock_quantity;
      });
      return map;
    },
    enabled: productIds.length > 0,
  });
};
