import { apiClient } from '../../../services/api/api-client';
import type { ApiSuccess } from '../../../types/api.types';

export interface CategoryItem {
  id: string;
  name: string;
  description: string | null;
  isActive: boolean;
  productsCount: number;
}

export interface UnitItem {
  id: string;
  name: string;
  symbol: string | null;
  allowDecimals: boolean;
  isActive: boolean;
  productsCount: number;
}

export interface ProductItem {
  id: string;
  code: string;
  name: string;
  categoryId: string | null;
  categoryName: string | null;
  unitId: string;
  unitName: string;
  unitSymbol: string | null;
  allowDecimals: boolean;
  sellingPrice: string;
  referenceCost: string;
  avgCost: string;
  reorderLevel: string;
  currentQuantity: string;
  isLowStock: boolean;
  isActive: boolean;
  createdAt: string;
}

export const productsApi = {
  // Categories
  listCategories: async (onlyActive = false) => {
    const res = await apiClient.get<ApiSuccess<CategoryItem[]>>('/categories', {
      params: onlyActive ? { isActive: 'true' } : undefined,
    });
    return res.data.data;
  },
  createCategory: async (payload: { name: string; description?: string }) => {
    const res = await apiClient.post<ApiSuccess<CategoryItem>>(
      '/categories',
      payload,
    );
    return res.data.data;
  },
  updateCategory: async (
    id: string,
    payload: { name?: string; description?: string | null },
  ) => {
    const res = await apiClient.put<ApiSuccess<CategoryItem>>(
      `/categories/${id}`,
      payload,
    );
    return res.data.data;
  },
  setCategoryStatus: async (id: string, isActive: boolean) => {
    const res = await apiClient.patch<ApiSuccess<CategoryItem>>(
      `/categories/${id}/status`,
      { isActive },
    );
    return res.data.data;
  },

  // Units
  listUnits: async (onlyActive = false) => {
    const res = await apiClient.get<ApiSuccess<UnitItem[]>>('/units', {
      params: onlyActive ? { isActive: 'true' } : undefined,
    });
    return res.data.data;
  },
  createUnit: async (payload: {
    name: string;
    symbol?: string;
    allowDecimals?: boolean;
  }) => {
    const res = await apiClient.post<ApiSuccess<UnitItem>>('/units', payload);
    return res.data.data;
  },
  updateUnit: async (
    id: string,
    payload: {
      name?: string;
      symbol?: string | null;
      allowDecimals?: boolean;
    },
  ) => {
    const res = await apiClient.put<ApiSuccess<UnitItem>>(
      `/units/${id}`,
      payload,
    );
    return res.data.data;
  },
  setUnitStatus: async (id: string, isActive: boolean) => {
    const res = await apiClient.patch<ApiSuccess<UnitItem>>(
      `/units/${id}/status`,
      { isActive },
    );
    return res.data.data;
  },

  // Products
  listProducts: async (params: {
    page?: number;
    limit?: number;
    search?: string;
    categoryId?: string;
    isActive?: string;
    lowStockOnly?: string;
  }) => {
    const res = await apiClient.get<ApiSuccess<ProductItem[]>>('/products', {
      params,
    });
    return res.data;
  },
  createProduct: async (payload: {
    code: string;
    name: string;
    categoryId?: string | null;
    unitId: string;
    sellingPrice: string;
    referenceCost: string;
    reorderLevel?: string;
    openingQuantity?: string;
    openingUnitCost?: string;
    openingNote?: string;
  }) => {
    const res = await apiClient.post<ApiSuccess<ProductItem>>(
      '/products',
      payload,
    );
    return res.data.data;
  },
  updateProduct: async (
    id: string,
    payload: {
      code?: string;
      name?: string;
      categoryId?: string | null;
      unitId?: string;
      sellingPrice?: string;
      referenceCost?: string;
      reorderLevel?: string;
    },
  ) => {
    const res = await apiClient.put<ApiSuccess<ProductItem>>(
      `/products/${id}`,
      payload,
    );
    return res.data.data;
  },
  setProductStatus: async (id: string, isActive: boolean) => {
    const res = await apiClient.patch<ApiSuccess<ProductItem>>(
      `/products/${id}/status`,
      { isActive },
    );
    return res.data.data;
  },
};
