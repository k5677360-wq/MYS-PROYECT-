import React from 'react';
import { ArrowRight, Package, PackageCheck, Boxes, AlertTriangle } from 'lucide-react';
import { ActiveTab, Movement, Product } from '../types';

interface DashboardProps {
  products: Product[];
  movements: Movement[];
  setActiveTab: (tab: ActiveTab) => void;
  onSelectProduct: (product: Product) => void;
  isAdmin?: boolean;
}

const movementLabels: Record<Movement['type'], string> = {
  ENTRADA: 'Entrada',
  SALIDA: 'Salida',
  AJUSTE: 'Ajuste',
  MERMA: 'Merma',
};

export const Dashboard: React.FC<DashboardProps> = ({
  products,
  movements,
  setActiveTab,
  onSelectProduct,
  isAdmin = false,
}) => {
  const inStock = products.filter(product => product.stock > 0).length;
  const quantity = products.reduce((total, product) => total + product.stock, 0);
  const lowStock = products.filter(product => typeof product.minStock === 'number' && product.stock <= product.minStock).length;
  const totalCost = products.reduce((total, product) => total + (product.costPrice ?? 0) * product.stock, 0);
  const photos = products.filter(product => product.image).slice(0, 8);
  const cards = [
    { label: 'Productos registrados', value: products.length, icon: Package },
    { label: 'Unidades en almacén', value: quantity, icon: Boxes },
    { label: 'Productos con existencias', value: inStock, icon: PackageCheck },
    ...(isAdmin ? [{ label: 'Productos con stock bajo', value: lowStock, icon: AlertTriangle }] : []),
  ];

  return (
    <div className="space-y-4 pb-6 sm:space-y-5 sm:pb-8">
      <h1 className="text-xl font-bold text-slate-900 sm:text-2xl">Resumen de inventario</h1>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {cards.map(({ label, value, icon: Icon }) => (
          <div key={label} className="rounded-xl border border-slate-200 bg-white p-3 shadow-sm sm:p-4">
            <div className="mb-2 flex items-center gap-2">
              <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-red-50 text-red-700">
                <Icon size={17} aria-hidden="true" />
              </span>
              <p className="break-all text-xl font-bold leading-none tabular-nums text-slate-900">{value.toLocaleString('es-PE')}</p>
            </div>
            <p className="text-xs leading-snug text-slate-600 sm:text-sm">{label}</p>
          </div>
        ))}
      </div>

      {photos.length > 0 && (
        <section className="rounded-xl border border-slate-200 bg-white p-3 shadow-sm sm:p-4">
          <div className="mb-2 flex flex-wrap items-center justify-between gap-x-2">
            <h2 className="text-base font-semibold text-slate-900">Productos con foto</h2>
            <button onClick={() => setActiveTab('products')} className="inline-flex min-h-11 items-center gap-1 text-xs font-semibold text-red-700">
              Ver productos <ArrowRight size={14} />
            </button>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {photos.map(product => (
              <button key={product.id} onClick={() => onSelectProduct(product)} className="min-w-0 rounded-lg border border-slate-100 p-2 text-left hover:bg-slate-50">
                <img src={product.image} alt={product.name} className="h-24 w-full rounded bg-slate-50 object-contain" />
                <span className="mt-2 line-clamp-2 text-xs font-semibold leading-snug text-slate-800" title={product.name}>{product.name}</span>
                <span className="text-xs text-slate-600">{product.stock} en almacén</span>
              </button>
            ))}
          </div>
        </section>
      )}

      {isAdmin && (
        <section className="rounded-xl border border-slate-200 bg-white p-4">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-sm font-bold text-slate-900">Últimos movimientos</h2>
            <button onClick={() => setActiveTab('kardex')} className="inline-flex items-center gap-1 text-xs font-semibold text-red-700">
              Ver Kardex <ArrowRight size={14} />
            </button>
          </div>
          <p className="mb-2 text-sm text-slate-600">Costo de la mercadería en almacén <strong className="text-slate-900">{totalCost.toLocaleString('es-PE', { style: 'currency', currency: 'PEN' })}</strong></p>
          {movements.length > 0 ? (
            <ul className="divide-y divide-slate-100">
              {movements.slice(0, 5).map(movement => (
                <li key={movement.id} className="flex flex-wrap items-center justify-between gap-2 py-2 text-xs">
                  <span className="font-medium text-slate-800">{movement.productName}</span>
                  <span className="text-slate-600">{movementLabels[movement.type]} · {movement.previousStock} → {movement.newStock}</span>
                </li>
              ))}
            </ul>
          ) : <p className="text-xs text-slate-600">Aún no hay movimientos registrados.</p>}
        </section>
      )}
    </div>
  );
};
