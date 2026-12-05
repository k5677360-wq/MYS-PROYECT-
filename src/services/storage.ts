import { Movement, Product, UserRecord } from '../types';
import { BusinessProfile } from '../types/business';
import { ApiError, apiRequest } from './api';
import type { ImportResult, ImportRow } from './inventoryExcel';

export const DEFAULT_TAGS = [
  'Garantía Oficial', 'Top Ventas', 'Gama Alta', 'Oferta Flash',
  'Nuevo Ingreso', 'Accesorios Pro', 'Importado USA',
];

export const DEFAULT_CATEGORIES = [
  'Tablets & iPads', 'Laptops & Cómputo', 'Cámaras & Fotografía',
  'Trípodes & Soportes', 'Relojes & Smartwatches', 'Audio, Drones & Gadgets',
];

type ProductInput = Omit<Product, 'id' | 'updatedAt'>;
export type MovementInput = { productId: string; type: Movement['type']; quantity: number; reason: string };
const pendingMovements = new Map<string, string>();

export interface InventorySnapshot {
  revision: number;
  products?: Product[];
  movements?: Movement[];
  business?: BusinessProfile | null;
}

interface BusinessRecord {
  business: BusinessProfile | null;
  version: string | null;
}

export const StorageService = {
  importProducts(rows: ImportRow[], preview: boolean): Promise<ImportResult> {
    return apiRequest('products/import', { method: 'POST', body: JSON.stringify({ rows, preview }) });
  },
  getSnapshot(publicCatalog: boolean, revision: number, signal?: AbortSignal): Promise<InventorySnapshot> {
    return apiRequest(`${publicCatalog ? 'catalog' : 'inventory'}/sync?revision=${revision}`, { signal });
  },

  getBackup(signal?: AbortSignal): Promise<{ version: number; exportedAt: string; products: Product[]; movements: Movement[]; business?: BusinessProfile | null }> {
    return apiRequest('inventory/backup', { signal });
  },

  getBusiness(signal?: AbortSignal): Promise<BusinessRecord> {
    return apiRequest('business', { signal });
  },

  getPublicBusiness(signal?: AbortSignal): Promise<{ business: BusinessProfile | null }> {
    return apiRequest('catalog/business', { signal });
  },

  saveBusiness(business: BusinessProfile, version: string | null): Promise<BusinessRecord> {
    return apiRequest('business', { method: 'PUT', body: JSON.stringify({ ...business, version }) });
  },

  async getProducts(): Promise<Product[]> {
    const result = await apiRequest<{ products: Product[] }>('products');
    return result.products;
  },

  async getPublicCatalog(): Promise<Product[]> {
    const result = await apiRequest<{ products: Product[] }>('catalog');
    return result.products;
  },

  async getPublicProductPhotos(id: string, signal: AbortSignal): Promise<string[]> {
    const { photos } = await apiRequest<{ photos: string[] }>(`catalog/photos/${encodeURIComponent(id)}`, { signal });
    return photos;
  },

  async createProduct(product: ProductInput): Promise<Product> {
    const result = await apiRequest<{ product: Product }>('products', {
      method: 'POST', body: JSON.stringify(product),
    });
    return result.product;
  },

  async updateProduct(id: string, product: ProductInput, expectedUpdatedAt?: string): Promise<Product> {
    const result = await apiRequest<{ product: Product }>(`products/${encodeURIComponent(id)}`, {
      method: 'PUT', body: JSON.stringify({ ...product, image: product.image ?? null, expectedUpdatedAt }),
    });
    return result.product;
  },

  async deleteProduct(id: string): Promise<void> {
    await apiRequest(`products/${encodeURIComponent(id)}`, { method: 'DELETE' });
  },

  async setProductVisibility(id: string, showInCatalog: boolean): Promise<void> {
    await apiRequest(`products/${encodeURIComponent(id)}/visibility`, {
      method: 'PATCH', body: JSON.stringify({ showInCatalog }),
    });
  },

  async getMovements(): Promise<Movement[]> {
    const result = await apiRequest<{ movements: Movement[] }>('movements');
    return result.movements;
  },

  async recordMovement(input: MovementInput, account: string): Promise<{ product?: Product; movement?: Movement }> {
    const bytes = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(JSON.stringify([account, input])));
    const key = `mys-movement:${Array.from(new Uint8Array(bytes), byte => byte.toString(16).padStart(2, '0')).join('')}`;
    let requestId = pendingMovements.get(key) ?? crypto.randomUUID();
    try {
      requestId = sessionStorage.getItem(key) ?? requestId;
      sessionStorage.setItem(key, requestId);
    } catch { /* La memoria conserva el identificador si el navegador restringe sessionStorage. */ }
    pendingMovements.set(key, requestId);
    const clear = () => {
      if (pendingMovements.get(key) === requestId) pendingMovements.delete(key);
      try { if (sessionStorage.getItem(key) === requestId) sessionStorage.removeItem(key); }
      catch { /* El movimiento ya quedó resuelto. */ }
    };
    try {
      const result = await apiRequest<{ product?: Product; movement?: Movement }>('movements', {
        method: 'POST', body: JSON.stringify({ ...input, requestId }), signal: AbortSignal.timeout(12000),
      });
      clear();
      return result;
    } catch (cause) {
      if (cause instanceof ApiError && cause.status >= 400 && cause.status < 500) {
        clear();
        throw cause;
      }
      throw new ApiError('El servidor aún no confirmó el movimiento.', 0, 'movement_unconfirmed');
    }
  },

  async getUsers(): Promise<UserRecord[]> {
    const result = await apiRequest<{ users: UserRecord[] }>('users');
    return result.users;
  },

  async createUser(input: { username: string; name: string; password: string; role: 'admin' | 'cajero' }): Promise<void> {
    await apiRequest('users', { method: 'POST', body: JSON.stringify(input) });
  },

  async setUserActive(id: string, active: boolean): Promise<void> {
    await apiRequest(`users/${encodeURIComponent(id)}`, { method: 'PATCH', body: JSON.stringify({ active }) });
  },

  async changeUserPassword(id: string, password: string): Promise<void> {
    await apiRequest(`users/${encodeURIComponent(id)}/password`, { method: 'PATCH', body: JSON.stringify({ password }) });
  },

  generateUniqueBarcode(): string {
    const random = Math.floor(100000000 + Math.random() * 900000000);
    return `775${random}`;
  },
};
