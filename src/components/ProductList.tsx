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
  Eye,
  EyeOff,
  Camera,
} from 'lucide-react';
import { Product } from '../types';
import { InventoryExcel } from './InventoryExcel';
import { ProductGallery, ProductPhotoDialog } from './ProductGallery';
import { productPhotos } from '../types/productPhotos';

function photoButtonLabel(product: Product) {
  const count = productPhotos(product).length;
  return count > 1 ? `Ver ${count} fotos` : 'Ver foto';
}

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
  onSetVisibility: (product: Product, visible: boolean) => Promise<void>;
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
  onSetVisibility,
  onQuickAdjustStock,
  onPrintBarcode,
  isAdmin = false,
}) => {
  const [search, setSearch] = useState('');
  const [photoProductId, setPhotoProductId] = useState<string>();
  const [photoIndex, setPhotoIndex] = useState(0);
  const photoProduct = products.find(product => product.id === photoProductId);
  const [selectedCategory, setSelectedCategory] = useState('');
  const [onlyLowStock, setOnlyLowStock] = useState(false);
  const [changingVisibility, setChangingVisibility] = useState<Set<string>>(() => new Set());
  const [compact, setCompact] = useState(() => window.matchMedia('(max-width: 767px)').matches);
  const [preferredView, setView] = useState<'table' | 'grid'>();
  const view = preferredView ?? (compact ? 'grid' : 'table');

  const openPhotos = (product: Product) => {
    setPhotoIndex(0);
    setPhotoProductId(product.id);
  };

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

  const toggleVisibility = async (product: Product) => {
    setChangingVisibility(current => new Set(current).add(product.id));
    try {
      await onSetVisibility(product, product.showInCatalog === false);
    } finally {
      setChangingVisibility(current => {
        const updated = new Set(current);
        updated.delete(product.id);
        return updated;
      });
    }
  };

  const visibilityButton = (product: Product) => {
    const visible = product.showInCatalog !== false;
    const Icon = visible ? Eye : EyeOff;
    return (
      <button
        type="button"
        role="switch"
        aria-label={`Mostrar ${product.name} en el catálogo de clientes`}
        aria-checked={visible}
        disabled={changingVisibility.has(product.id)}
        onClick={() => { void toggleVisibility(product); }}
        className={`inline-flex min-h-10 items-center gap-2 self-start whitespace-nowrap rounded-lg px-2.5 text-xs font-semibold disabled:opacity-50 ${visible ? 'bg-emerald-50 text-emerald-800' : 'bg-slate-100 text-slate-700'}`}
      >
        <Icon size={15} aria-hidden="true" />
        {visible ? 'Visible en web' : 'Oculto en web'}
      </button>
    );
  };

  return (
    <div className="space-y-4 sm:space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900 sm:text-2xl">Productos</h1>
          <p className="mt-1 text-sm text-slate-600">
            {products.length === 1 ? '1 artículo' : `${products.length} artículos`}
          </p>
        </div>
        {isAdmin && (
          <button
            onClick={onNewProduct}
            className="inline-flex min-h-11 items-center gap-2 rounded-lg px-3 text-sm font-semibold text-white sm:px-4"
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
          aria-label="Categoría"
          className="min-h-11 min-w-0 max-w-full grow cursor-pointer rounded-lg px-3 py-2 text-sm transition md:grow-0"
          style={{ border: '1px solid var(--border)', background: 'var(--surface-2)', color: 'var(--text-secondary)', outline: 'none', minWidth: 140 }}
        >
          <option value="">Todas las categorías</option>
          {categories.map(c => <option key={c} value={c}>{c}</option>)}
        </select>

        {/* Low stock toggle */}
        {isAdmin && <button
          onClick={() => setOnlyLowStock(v => !v)}
          aria-pressed={onlyLowStock}
          className="inline-flex min-h-11 items-center gap-2 whitespace-nowrap rounded-lg px-3 text-sm font-semibold transition"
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
          className="ml-auto flex overflow-hidden rounded-lg md:ml-0"
          style={{ border: '1px solid var(--border)', flexShrink: 0 }}
        >
          <button
            type="button"
            aria-label="Vista de tabla"
            aria-pressed={view === 'table'}
            onClick={() => setView('table')}
            className="grid size-10 place-items-center transition-colors"
            style={{ background: view === 'table' ? 'var(--surface-3)' : 'var(--surface-2)', color: view === 'table' ? 'var(--text-primary)' : 'var(--text-muted)' }}
          >
            <ListIcon size={15} />
          </button>
          <button
            type="button"
            aria-label="Vista de tarjetas"
            aria-pressed={view === 'grid'}
            onClick={() => setView('grid')}
            className="grid size-10 place-items-center transition-colors"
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
      {filtered.length !== products.length && (
        <p role="status" className="text-sm text-slate-600">
          {filtered.length} de {products.length} productos
        </p>
      )}

      {filtered.length === 0 ? (
        <div
          className="rounded-xl py-16 text-center"
          style={{ background: 'var(--surface)', border: '1px solid var(--border)' }}
        >
          <Package size={36} style={{ color: 'var(--text-muted)', margin: '0 auto 10px' }} />
          <p style={{ fontSize: 14, fontWeight: 600, color: 'var(--text-secondary)' }}>Sin resultados</p>
          <p className="mt-1 text-sm text-slate-600">Ajusta la búsqueda o los filtros.</p>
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
                  {['Fotos', 'Producto', 'Categoría', ...(isAdmin ? ['Costo'] : []), 'Venta', 'Stock', 'Etiquetas', ...(isAdmin ? ['Catálogo web'] : []), 'Acciones'].map(h => (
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
                          <button type="button" aria-label={`${photoButtonLabel(p)} de ${p.name}`} onClick={() => openPhotos(p)} className="inline-flex min-h-11 items-center gap-2 whitespace-nowrap rounded-lg border border-slate-200 bg-slate-50 p-1.5 pr-2.5 text-xs font-semibold text-slate-800 hover:bg-slate-100">
                            <img src={p.image} alt="" className="size-8 shrink-0 rounded-md bg-white object-contain" />
                            {photoButtonLabel(p)}
                          </button>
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
                              title="Registrar venta"
                              aria-label={`Registrar venta de ${p.name}`}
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
                                title="Registrar compra"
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

                      {isAdmin && <td className="px-4 py-3">{visibilityButton(p)}</td>}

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
        <div className="grid grid-cols-1 gap-3 min-[480px]:grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 sm:gap-4">
          {filtered.map(p => {
            const isLow = typeof p.minStock === 'number' && p.stock <= p.minStock;
            return (
              <div
                key={p.id}
                className="flex min-w-0 flex-col overflow-hidden rounded-xl shadow-sm transition-shadow hover:shadow-md"
                style={{ background: 'var(--surface)', border: '1px solid var(--border)' }}
              >
                {/* Product image */}
                <div
                  className="relative h-36 overflow-hidden sm:h-32"
                  style={{ background: 'var(--surface-3)' }}
                >
                  {p.image ? (
                    <button type="button" aria-label={`${photoButtonLabel(p)} de ${p.name}`} onClick={() => openPhotos(p)} className="group block size-full overflow-hidden focus-visible:outline-offset-[-3px]">
                      <img src={p.image} alt="" className="h-full w-full object-contain" />
                      <span className="absolute bottom-2 left-2 inline-flex min-h-9 items-center gap-1.5 rounded-full border border-white/90 bg-white px-3 text-xs font-semibold text-slate-900 shadow-sm group-hover:bg-slate-100">
                        <Camera size={14} aria-hidden="true" /> {photoButtonLabel(p)}
                      </span>
                    </button>
                  ) : (
                    <div className="w-full h-full flex items-center justify-center">
                      <Package size={32} style={{ color: 'var(--text-muted)' }} />
                    </div>
                  )}
                  {isLow && (
                    <div
                      className="absolute right-3 top-3 rounded-full px-2 py-1 text-xs font-semibold"
                      style={{ background: '#fef2f2', color: '#dc2626', border: '1px solid #fecaca' }}
                    >
                      {p.stock === 0 ? 'Sin stock' : 'Bajo'}
                    </div>
                  )}
                </div>

                {/* Info */}
                <div className="flex flex-1 flex-col gap-2.5 p-3.5">
                  <p className="line-clamp-2 text-sm font-semibold leading-snug text-slate-900">
                    {p.name}
                  </p>
                  <div className="flex items-center justify-between gap-1 flex-wrap">
                    <p className="break-all font-mono text-xs text-slate-600">{p.code}</p>
                    {p.location && (
                      <span
                        className="break-words rounded-md px-1.5 py-0.5 text-xs font-medium"
                        style={{ background: '#fef3c7', color: '#92400e' }}
                      >
                        📍 {p.location}
                      </span>
                    )}
                  </div>

                  <div className="mt-auto flex items-center justify-between gap-2">
                    <span className="text-lg font-bold tabular-nums text-slate-900">
                      S/ {p.sellingPrice.toFixed(2)}
                    </span>
                    <div className="flex items-center gap-1">
                      <button onClick={() => onQuickAdjustStock(p, -1)} disabled={p.stock <= 0} title="Registrar venta" aria-label={`Registrar venta de ${p.name}`} className="grid size-11 place-items-center rounded-lg bg-slate-100 text-slate-700 hover:text-red-700 disabled:opacity-30 md:size-8">
                        <MinusCircle size={14} />
                      </button>
                      <span aria-label={`${p.stock} en stock`} className={`min-w-6 text-center text-sm font-bold tabular-nums ${isLow ? 'text-red-700' : 'text-slate-900'}`}>
                        {p.stock}
                      </span>
                      {isAdmin && (
                        <button onClick={() => onQuickAdjustStock(p, 1)} className="grid size-11 place-items-center rounded-lg bg-slate-100 text-slate-700 hover:text-green-700 md:size-8" title="Registrar compra">
                          <PlusCircle size={14} />
                        </button>
                      )}
                    </div>
                  </div>

                  {isAdmin && visibilityButton(p)}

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
      {photoProduct && (
        <ProductPhotoDialog title={photoProduct.name} onClose={() => setPhotoProductId(undefined)}>
          <div className="p-3 sm:p-6"><ProductGallery photos={productPhotos(photoProduct)} name={photoProduct.name} index={photoIndex} onSelect={setPhotoIndex} /></div>
        </ProductPhotoDialog>
      )}
    </div>
  );
};
