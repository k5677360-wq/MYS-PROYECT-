import React, { useEffect, useState, useMemo } from 'react';
import {
  Search,
  Plus,
  Edit3,
  Trash2,
  Printer,
  AlertTriangle,
  Package,
  PlusCircle,
  MinusCircle,
  Tag,
  LayoutGrid,
  List as ListIcon,
  X,
  Filter,
} from 'lucide-react';
import { Product } from '../types';
import { InventoryExcel } from './InventoryExcel';

interface ProductListProps {
  products: Product[];
  categories: string[];
  availableTags: string[];
  activeTagFilter?: string | null;
  globalSearch?: string;
  onClearTagFilter?: () => void;
  onNewProduct: () => void;
  onImported: () => void;
  onEditProduct: (product: Product) => void;
  onDeleteProduct: (productId: string) => void;
  onQuickAdjustStock: (product: Product, delta: number) => void;
  onPrintBarcode: (product: Product) => void;
  isAdmin?: boolean;
}

export const ProductList: React.FC<ProductListProps> = ({
  products,
  categories,
  availableTags,
  activeTagFilter,
  globalSearch = '',
  onClearTagFilter,
  onNewProduct,
  onImported,
  onEditProduct,
  onDeleteProduct,
  onQuickAdjustStock,
  onPrintBarcode,
  isAdmin = false,
}) => {
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('');
  const [onlyLowStock, setOnlyLowStock] = useState(false);
  const [compact, setCompact] = useState(() => window.matchMedia('(max-width: 767px)').matches);
  const [preferredView, setView] = useState<'table' | 'grid'>();
  const view = preferredView ?? (compact ? 'grid' : 'table');

  useEffect(() => {
    const screen = window.matchMedia('(max-width: 767px)');
    const update = () => setCompact(screen.matches);
    screen.addEventListener('change', update);
    return () => screen.removeEventListener('change', update);
  }, []);

  const filtered = useMemo(() => {
    return products.filter(p => {
      const matchesQuery = (q: string) =>
        p.name.toLowerCase().includes(q) ||
        p.code.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q);
      const matchSearch = [search, globalSearch].every(query => matchesQuery(query.trim().toLowerCase()));
      const matchCat = !selectedCategory || p.category === selectedCategory;
      const matchLow = !onlyLowStock || (typeof p.minStock === 'number' && p.stock <= p.minStock);
      const matchTag = !activeTagFilter || (p.tags || []).includes(activeTagFilter);
      return matchSearch && matchCat && matchLow && matchTag;
    });
  }, [products, search, globalSearch, selectedCategory, onlyLowStock, activeTagFilter]);

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 style={{ fontSize: 20, fontWeight: 700, color: 'var(--text-primary)' }}>Catálogo de Productos</h1>
          <p style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 2 }}>
            {products.length} artículos registrados
          </p>
        </div>
        {isAdmin && (
          <button
            onClick={onNewProduct}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold text-white self-start sm:self-auto"
            style={{ background: 'var(--accent)' }}
          >
            <Plus size={15} />
            Nuevo Producto
          </button>
        )}
      </div>
      {isAdmin && <InventoryExcel products={products} onImported={onImported} />}

      {/* Filters bar */}
      <div
        className="flex flex-wrap items-center gap-2 rounded-xl p-3 sm:p-4"
        style={{ background: 'var(--surface)', border: '1px solid var(--border)' }}
      >
        {/* Search */}
        <div className="relative w-full min-w-0 md:flex-1">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2" style={{ color: 'var(--text-muted)' }} />
          <input
            type="text"
            value={search}
            onChange={e => setSearch(e.target.value)}
            aria-label="Buscar por nombre, código o categoría"
            placeholder="Buscar por nombre o código"
            className="w-full rounded-lg py-2 pl-9 pr-3 text-base transition sm:text-sm"
            style={{ border: '1px solid var(--border)', background: 'var(--surface-2)', color: 'var(--text-primary)', outline: 'none' }}
          />
        </div>

        {/* Category filter */}
        <select
          value={selectedCategory}
          onChange={e => setSelectedCategory(e.target.value)}
          className="min-w-0 max-w-full cursor-pointer rounded-lg px-3 py-2 text-sm transition"
          style={{ border: '1px solid var(--border)', background: 'var(--surface-2)', color: 'var(--text-secondary)', outline: 'none', minWidth: 140 }}
        >
          <option value="">Todas las categorías</option>
          {categories.map(c => <option key={c} value={c}>{c}</option>)}
        </select>

        {/* Low stock toggle */}
        {isAdmin && <button
          onClick={() => setOnlyLowStock(v => !v)}
          className="inline-flex items-center gap-2 px-3 py-2 rounded-lg text-sm font-semibold transition whitespace-nowrap"
          style={{
            border: '1px solid var(--border)',
            background: onlyLowStock ? '#fef2f2' : 'var(--surface-2)',
            color: onlyLowStock ? '#dc2626' : 'var(--text-secondary)',
          }}
        >
          <AlertTriangle size={13} />
          Stock crítico
        </button>}

        {/* View toggle */}
        <div
          className="flex rounded-lg overflow-hidden"
          style={{ border: '1px solid var(--border)', flexShrink: 0 }}
        >
          <button
            type="button"
            aria-label="Vista de tabla"
            aria-pressed={view === 'table'}
            onClick={() => setView('table')}
            className="p-2 transition-colors"
            style={{ background: view === 'table' ? 'var(--surface-3)' : 'var(--surface-2)', color: view === 'table' ? 'var(--text-primary)' : 'var(--text-muted)' }}
          >
            <ListIcon size={15} />
          </button>
          <button
            type="button"
            aria-label="Vista de tarjetas"
            aria-pressed={view === 'grid'}
            onClick={() => setView('grid')}
            className="p-2 transition-colors"
            style={{ background: view === 'grid' ? 'var(--surface-3)' : 'var(--surface-2)', color: view === 'grid' ? 'var(--text-primary)' : 'var(--text-muted)', borderLeft: '1px solid var(--border)' }}
          >
            <LayoutGrid size={15} />
          </button>
        </div>
      </div>

      {/* Active tag filter banner */}
      {activeTagFilter && (
        <div
          className="flex items-center gap-2 px-4 py-2.5 rounded-lg"
          style={{ background: 'rgba(192,57,43,0.06)', border: '1px solid rgba(192,57,43,0.2)' }}
        >
          <Tag size={13} style={{ color: 'var(--accent)' }} />
          <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--accent)' }}>
            Filtrando por etiqueta: <strong>"{activeTagFilter}"</strong>
          </span>
          <button
            onClick={onClearTagFilter}
            className="ml-auto rounded-full p-0.5 transition-colors"
            style={{ color: 'var(--accent)' }}
          >
            <X size={14} />
          </button>
        </div>
      )}

      {/* Count */}
      <p style={{ fontSize: 12, color: 'var(--text-muted)' }}>
        Mostrando <strong style={{ color: 'var(--text-secondary)' }}>{filtered.length}</strong> de {products.length} productos
      </p>

      {filtered.length === 0 ? (
        <div
          className="rounded-xl py-16 text-center"
          style={{ background: 'var(--surface)', border: '1px solid var(--border)' }}
        >
          <Package size={36} style={{ color: 'var(--text-muted)', margin: '0 auto 10px' }} />
          <p style={{ fontSize: 14, fontWeight: 600, color: 'var(--text-secondary)' }}>Sin resultados</p>
          <p style={{ fontSize: 12, color: 'var(--text-muted)', marginTop: 4 }}>Ajusta los filtros o registra un nuevo producto</p>
          <button onClick={onNewProduct} className="mt-4 inline-flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-semibold text-white" style={{ background: 'var(--accent)' }}>
            <Plus size={14} /> Nuevo Producto
          </button>
        </div>
      ) : view === 'table' ? (

        /* ===== TABLE VIEW ===== */
        <div
          className="rounded-xl overflow-hidden"
          style={{ background: 'var(--surface)', border: '1px solid var(--border)' }}
        >
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr style={{ background: 'var(--surface-2)' }}>
                  {['', 'Producto', 'Categoría', ...(isAdmin ? ['Costo'] : []), 'Venta', 'Stock', 'Etiquetas', 'Acciones'].map(h => (
                    <th
                      key={h}
                      className="px-4 py-3 text-left"
                      style={{ fontSize: 10, fontWeight: 700, color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em', whiteSpace: 'nowrap' }}
                    >
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {filtered.map((p, i) => {
                  const isLow = typeof p.minStock === 'number' && p.stock <= p.minStock;
                  return (
                    <tr
                      key={p.id}
                      style={{ borderTop: i > 0 ? '1px solid var(--border)' : undefined }}
                      onMouseEnter={e => (e.currentTarget.style.background = 'var(--surface-2)')}
                      onMouseLeave={e => (e.currentTarget.style.background = '')}
                    >
                      {/* Thumbnail */}
                      <td className="pl-4 py-3 pr-1">
                        {p.image ? (
                          <img
                            src={p.image}
                            alt={p.name}
                            style={{ width: 36, height: 36, borderRadius: 7, objectFit: 'cover', border: '1px solid var(--border)', display: 'block' }}
                          />
                        ) : (
                          <div
                            style={{ width: 36, height: 36, borderRadius: 7, background: 'var(--surface-3)', border: '1px solid var(--border)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
                          >
                            <Package size={15} style={{ color: 'var(--text-muted)' }} />
                          </div>
                        )}
                      </td>

                      {/* Name + Code */}
                      <td className="px-3 py-3">
                        <p style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-primary)', whiteSpace: 'nowrap', maxWidth: 180, overflow: 'hidden', textOverflow: 'ellipsis' }}>
                          {p.name}
                        </p>
                        <div className="flex items-center gap-1.5 flex-wrap">
                          <span style={{ fontSize: 10, color: 'var(--text-muted)', fontFamily: 'monospace' }}>{p.code}</span>
                          {p.location && (
                            <span
                              className="text-[9px] font-semibold px-1.5 py-0.2 rounded"
                              style={{ background: '#fef3c7', color: '#92400e', border: '1px solid #fde68a' }}
                              title="Ubicación física en almacén"
                            >
                              📍 {p.location}
                            </span>
                          )}
                        </div>
                      </td>

                      <td className="px-4 py-3">
                        <span style={{ fontSize: 11, color: 'var(--text-secondary)' }}>{p.category}</span>
                      </td>

                      {isAdmin && (
                        <td className="px-4 py-3">
                          <span style={{ fontSize: 11, color: 'var(--text-secondary)' }}>S/ {(p.costPrice ?? 0).toFixed(2)}</span>
                        </td>
                      )}

                      <td className="px-4 py-3">
                        <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--text-primary)' }}>S/ {p.sellingPrice.toFixed(2)}</span>
                      </td>

                      {/* Stock with +/- */}
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-1.5">
                          <button
                            onClick={() => onQuickAdjustStock(p, -1)}
                            disabled={p.stock <= 0}
                            title="Registrar salida"
                            aria-label={`Registrar salida de ${p.name}`}
                            style={{ color: 'var(--text-muted)', padding: 2 }}
                            className="hover:text-red-500 disabled:opacity-30 transition-colors"
                          >
                            <MinusCircle size={15} />
                          </button>
                          <span style={{ fontSize: 14, fontWeight: 800, color: isLow ? '#dc2626' : 'var(--text-primary)', minWidth: 24, textAlign: 'center' }}>
                            {p.stock}
                          </span>
                          {isAdmin && (
                            <button
                              onClick={() => onQuickAdjustStock(p, 1)}
                              style={{ color: 'var(--text-muted)', padding: 2 }}
                              className="hover:text-green-600 transition-colors"
                              title="Registrar entrada"
                            >
                              <PlusCircle size={15} />
                            </button>
                          )}
                        </div>
                        {isLow && (
                          <span style={{ fontSize: 9, color: '#dc2626', fontWeight: 700, display: 'block', marginTop: 1 }}>
                            {p.stock === 0 ? 'Sin stock' : '⚠ Bajo'}
                          </span>
                        )}
                      </td>

                      {/* Tags */}
                      <td className="px-4 py-3">
                        <div className="flex flex-wrap gap-1" style={{ maxWidth: 160 }}>
                          {(p.tags || []).slice(0, 2).map(t => (
                            <span
                              key={t}
                              className="px-1.5 py-0.5 rounded text-[9px] font-semibold"
                              style={{ background: 'var(--surface-3)', color: 'var(--text-secondary)', border: '1px solid var(--border)', whiteSpace: 'nowrap' }}
                            >
                              {t}
                            </span>
                          ))}
                          {(p.tags || []).length > 2 && (
                            <span style={{ fontSize: 9, color: 'var(--text-muted)' }}>+{p.tags.length - 2}</span>
                          )}
                        </div>
                      </td>

                      {/* Actions */}
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-1">
                          {isAdmin && (
                            <button
                              onClick={() => onEditProduct(p)}
                              className="p-1.5 rounded-lg transition-colors"
                              style={{ color: 'var(--text-muted)' }}
                              title="Editar"
                            >
                              <Edit3 size={14} />
                            </button>
                          )}
                          <button
                            onClick={() => onPrintBarcode(p)}
                            className="p-1.5 rounded-lg transition-colors"
                            style={{ color: 'var(--text-muted)' }}
                            title="Imprimir etiqueta"
                          >
                            <Printer size={14} />
                          </button>
                          {isAdmin && (
                            <button
                              onClick={() => onDeleteProduct(p.id)}
                              className="p-1.5 rounded-lg transition-colors hover:text-red-500"
                              style={{ color: 'var(--text-muted)' }}
                              title="Eliminar"
                            >
                              <Trash2 size={14} />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

      ) : (

        /* ===== GRID VIEW ===== */
        <div className="grid grid-cols-1 gap-3 min-[400px]:grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 sm:gap-4">
          {filtered.map(p => {
            const isLow = typeof p.minStock === 'number' && p.stock <= p.minStock;
            return (
              <div
                key={p.id}
                className="rounded-xl overflow-hidden transition-shadow hover:shadow-md"
                style={{ background: 'var(--surface)', border: '1px solid var(--border)' }}
              >
                {/* Product image */}
                <div
                  className="relative"
                  style={{ height: 120, background: 'var(--surface-3)', overflow: 'hidden' }}
                >
                  {p.image ? (
                    <img
                      src={p.image}
                      alt={p.name}
                      style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                    />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center">
                      <Package size={32} style={{ color: 'var(--text-muted)' }} />
                    </div>
                  )}
                  {isLow && (
                    <div
                      className="absolute top-2 right-2 px-1.5 py-0.5 rounded text-[9px] font-bold"
                      style={{ background: '#fef2f2', color: '#dc2626', border: '1px solid #fecaca' }}
                    >
                      {p.stock === 0 ? 'Sin stock' : 'Bajo'}
                    </div>
                  )}
                </div>

                {/* Info */}
                <div className="p-3 space-y-2">
                  <p style={{ fontSize: 11, fontWeight: 700, color: 'var(--text-primary)', lineHeight: 1.3 }} className="line-clamp-2">
                    {p.name}
                  </p>
                  <div className="flex items-center justify-between gap-1 flex-wrap">
                    <p style={{ fontSize: 10, color: 'var(--text-muted)', fontFamily: 'monospace' }}>{p.code}</p>
                    {p.location && (
                      <span
                        className="text-[9px] font-semibold px-1 py-0.2 rounded"
                        style={{ background: '#fef3c7', color: '#92400e' }}
                      >
                        📍 {p.location}
                      </span>
                    )}
                  </div>

                  <div className="flex items-center justify-between">
                    <span style={{ fontSize: 13, fontWeight: 800, color: 'var(--text-primary)' }}>
                      S/ {p.sellingPrice.toFixed(2)}
                    </span>
                    <div className="flex items-center gap-1">
                      <button onClick={() => onQuickAdjustStock(p, -1)} disabled={p.stock <= 0} title="Registrar salida" aria-label={`Registrar salida de ${p.name}`} style={{ color: 'var(--text-muted)' }} className="grid size-9 place-items-center rounded hover:text-red-500 disabled:opacity-30 md:size-auto">
                        <MinusCircle size={14} />
                      </button>
                      <span style={{ fontSize: 13, fontWeight: 700, color: isLow ? '#dc2626' : 'var(--text-primary)', minWidth: 20, textAlign: 'center' }}>
                        {p.stock}
                      </span>
                      {isAdmin && (
                        <button onClick={() => onQuickAdjustStock(p, 1)} style={{ color: 'var(--text-muted)' }} className="grid size-9 place-items-center rounded hover:text-green-600 md:size-auto" title="Registrar entrada">
                          <PlusCircle size={14} />
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Action row */}
                  <div className="flex items-center gap-1 pt-1" style={{ borderTop: '1px solid var(--border)' }}>
                    {isAdmin && (
                      <button onClick={() => onEditProduct(p)} className="min-h-10 flex-1 rounded py-1 text-xs font-semibold transition-colors md:min-h-0" style={{ color: 'var(--text-secondary)', background: 'var(--surface-2)' }}>
                        Editar
                      </button>
                    )}
                    {isAdmin && (
                      <button onClick={() => onDeleteProduct(p.id)} aria-label={`Eliminar ${p.name}`} className="grid size-10 place-items-center rounded p-1 transition-colors hover:text-red-500 md:size-auto" style={{ color: 'var(--text-muted)' }}>
                        <Trash2 size={13} />
                      </button>
                    )}
                    <button onClick={() => onPrintBarcode(p)} aria-label={`Imprimir etiqueta de ${p.name}`} className={`inline-flex min-h-10 min-w-10 items-center justify-center rounded p-1 transition-colors md:min-h-0 md:min-w-0 ${!isAdmin ? 'flex-1 gap-1 text-xs font-semibold' : ''}`} style={{ color: 'var(--text-muted)', background: !isAdmin ? 'var(--surface-2)' : undefined }}>
                      <Printer size={13} />
                      {!isAdmin && <span>Etiqueta</span>}
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
