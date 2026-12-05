export interface Product {
  id: string;
  code: string; // Barcode or SKU
  name: string;
  category: string;
  tags: string[]; // Etiquetas comerciales (ej: Gama Alta, Garantía 1 Año, Oferta Flash)
  costPrice?: number; // Nunca se envía al cajero ni al catálogo público
  sellingPrice: number; // Precio de venta
  stock: number; // Stock actual
  minStock?: number; // Reservado para administración
  unit: string; // Unidad (ej: Unidad, Kit, Pack)
  image?: string; // Base64 data URL o URL de la foto del producto
  additionalImages?: string[];
  photoCount?: number;
  location?: string; // Ubicación física en almacén (ej: Estante A-2, Vitrina Principal, Gaveta 3)
  showInCatalog?: boolean;
  updatedAt?: string;
}

export type MovementType = 'ENTRADA' | 'SALIDA' | 'AJUSTE' | 'MERMA';

export interface Movement {
  id: string;
  productId: string;
  productName: string;
  productCode: string;
  type: MovementType;
  quantity: number;
  previousStock: number;
  newStock: number;
  reason: string;
  date: string;
  user: string;
}

export interface UserSession {
  username: string;
  role: 'admin' | 'cajero';
  name: string;
  idleRemainingMs: number;
}

export interface UserRecord extends Pick<UserSession, 'username' | 'role' | 'name'> {
  id: string;
  active: number;
  createdAt: string;
}

export type ActiveTab = 'dashboard' | 'products' | 'kardex' | 'barcodes' | 'client_catalog' | 'users' | 'business';

export interface PrintItem {
  productId: string;
  copies: number;
}
