import React, { useEffect, useState, useMemo } from 'react';
import {
  Search,
  MessageCircle,
  Tag,
  CheckCircle,
  XCircle,
  Eye,
  X,
  Share2,
  Lock,
  ShoppingBag,
} from 'lucide-react';
import { Product } from '../types';
import { BusinessProfile, DEFAULT_BUSINESS } from '../types/business';
import { businessForCatalog, whatsAppLink } from '../services/business';

interface ClientCatalogViewProps {
  products: Product[];
  savedBusiness?: BusinessProfile | null;
  categories: string[];
  loading: boolean;
  error: string;
  onBackToAdmin?: () => void;
}

export const ClientCatalogView: React.FC<ClientCatalogViewProps> = ({
  products,
  savedBusiness,
  categories,
  loading,
  error,
  onBackToAdmin,
}) => {
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [selectedProductId, setSelectedProductId] = useState<string | null>(null);
  const selectedProduct = products.find(product => product.id === selectedProductId);
  const [copiedLink, setCopiedLink] = useState(false);

  const business = businessForCatalog(savedBusiness);
  const logo = business.logo || (business.name === DEFAULT_BUSINESS.name ? '/logo.png' : '');
  const initials = business.name.split(/\s+/).slice(0, 2).map(word => word[0]).join('').toUpperCase();

  useEffect(() => {
    const previousTitle = document.title;
    document.title = `${business.name} | Catálogo`;
    return () => { document.title = previousTitle; };
  }, [business.name]);

  const filtered = useMemo(() => {
    return products.filter(p => {
      const q = search.toLowerCase();
      const matchSearch =
        !q ||
        p.name.toLowerCase().includes(q) ||
        p.code.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        (p.tags || []).some(t => t.toLowerCase().includes(q));
      const matchCat = selectedCategory === 'all' || p.category === selectedCategory;
      return matchSearch && matchCat;
    });
  }, [products, search, selectedCategory]);

  const handleShare = () => {
    const catalogUrl = new URL('/catalogo', window.location.origin);
    if (navigator.share) {
      navigator.share({
        title: `${business.name} | Catálogo`,
        url: catalogUrl.href,
      }).catch(() => {});
    } else {
      void navigator.clipboard.writeText(catalogUrl.href).then(() => {
        setCopiedLink(true);
        setTimeout(() => setCopiedLink(false), 2500);
      }).catch(() => {});
    }
  };

  const getWhatsAppLink = (product: Product) => {
    const item = `${product.name} (SKU: ${product.code}) por S/ ${product.sellingPrice.toFixed(2)}`;
    const inquiry = product.stock > 0 ? `Quiero comprar ${item}.` : `¿Cuándo volverá a estar disponible ${item}?`;
    return whatsAppLink(business.whatsapp, `Hola, ${business.name}. ${inquiry}`);
  };

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col font-sans">
      {/* Client Top Header */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-30 shadow-xs">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-2 px-3 py-3.5 sm:gap-4 sm:px-6 lg:px-8">
          {/* Brand */}
          <div className="flex min-w-0 items-center gap-2.5">
            <div aria-hidden="true" className="grid size-10 shrink-0 place-items-center overflow-hidden rounded-xl bg-slate-100 text-sm font-bold text-slate-800">
              {logo ? <img src={logo} alt="" className="size-full object-contain p-1" /> : initials}
            </div>
            <span className="truncate text-lg font-bold tracking-tight text-slate-900 sm:text-xl" title={business.name}>{business.name}</span>
          </div>

          {/* Actions */}
          <div className="flex shrink-0 items-center gap-1 sm:gap-2">
            <button
              onClick={handleShare}
              className="inline-flex min-h-11 items-center gap-1.5 rounded-lg bg-slate-100 px-3 text-xs font-semibold text-slate-700 transition hover:bg-slate-200"
              title="Compartir enlace de catálogo"
              aria-label="Compartir enlace de catálogo"
            >
              <Share2 size={14} />
              <span>{copiedLink ? 'Enlace copiado' : 'Compartir'}</span>
            </button>

            {onBackToAdmin && (
              <button
                onClick={onBackToAdmin}
                className="inline-flex min-h-11 items-center gap-1.5 rounded-lg bg-slate-900 px-3 text-xs font-semibold text-white transition hover:bg-slate-800"
                aria-label="Volver al inventario"
              >
                <Lock size={13} aria-hidden="true" />
                <span>Volver</span>
              </button>
            )}
          </div>
        </div>

        {/* Hero search bar inside header */}
        <div className="bg-slate-100/70 border-t border-slate-200 py-3 px-4 sm:px-6">
          <div className="max-w-3xl mx-auto flex items-center gap-2">
            <div className="relative flex-1">
              <Search
                size={16}
                className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400"
              />
              <input
                type="text"
                value={search}
                onChange={e => setSearch(e.target.value)}
                placeholder="Buscar por tablet, laptop, cámara, trípode, reloj..."
                className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-white border border-slate-200 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-red-500 shadow-2xs"
              />
            </div>
            {search && (
              <button
                onClick={() => setSearch('')}
                className="px-3 py-2 text-xs font-semibold text-slate-600 bg-white border border-slate-200 rounded-xl hover:bg-slate-50"
              >
                Limpiar
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Main Client Content */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
        {/* Banner Notice */}
        <div className="bg-gradient-to-r from-slate-950 via-slate-900 to-slate-950 text-white rounded-2xl p-5 shadow-sm flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border border-slate-800">
          <div>
            <h1 className="break-words text-lg font-extrabold text-white sm:text-xl">
              {business.catalogTitle}
            </h1>
            {business.description && <p className="mt-1 whitespace-pre-line break-words text-sm text-slate-300">{business.description}</p>}
          </div>
          {business.whatsapp && <a
            href={whatsAppLink(business.whatsapp, `Hola, ${business.name}. Quisiera hacer una consulta sobre sus productos.`)}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex min-h-11 items-center gap-2 whitespace-nowrap rounded-xl bg-emerald-700 px-4 text-sm font-semibold text-white hover:bg-emerald-800"
          >
            <MessageCircle size={15} />
            Contactar por WhatsApp
          </a>}
        </div>

        {/* Category Pills Filter */}
        <div className="flex items-center gap-2 overflow-x-auto pb-2 scrollbar-none">
          <button
            onClick={() => setSelectedCategory('all')}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition whitespace-nowrap ${
              selectedCategory === 'all'
                ? 'bg-slate-900 text-white shadow-xs'
                : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
            }`}
          >
            Todos ({products.length})
          </button>
          {categories.map(cat => {
            const count = products.filter(p => p.category === cat).length;
            if (count === 0) return null;
            const isSelected = selectedCategory === cat;
            return (
              <button
                key={cat}
                onClick={() => setSelectedCategory(cat)}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition whitespace-nowrap ${
                  isSelected
                    ? 'bg-slate-900 text-white shadow-xs'
                    : 'bg-white text-slate-600 border border-slate-200 hover:bg-slate-50'
                }`}
              >
                {cat} ({count})
              </button>
            );
          })}
        </div>

        {/* Products Grid */}
        {error && <p role="alert" className="mb-4 text-sm text-red-700">{error}</p>}
        {loading ? <p role="status" className="py-10 text-center text-sm text-slate-600">Cargando catálogo…</p> : error && !products.length ? null : filtered.length === 0 ? (
          <div className="bg-white rounded-2xl border border-slate-200 p-12 text-center">
            <ShoppingBag size={40} className="mx-auto text-slate-300 mb-3" />
            <h3 className="text-sm font-bold text-slate-800">No encontramos productos en esta búsqueda</h3>
            <p className="text-xs text-slate-500 mt-1">Prueba con otro término o selecciona otra categoría.</p>
            <button
              onClick={() => { setSearch(''); setSelectedCategory('all'); }}
              className="mt-4 px-4 py-2 bg-slate-900 text-white text-xs font-bold rounded-xl"
            >
              Ver Todo el Catálogo
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-5">
            {filtered.map(product => {
              const inStock = product.stock > 0;
              return (
                <div
                  key={product.id}
                  className="bg-white rounded-2xl border border-slate-200 overflow-hidden flex flex-col shadow-2xs hover:shadow-md transition-all duration-200 group"
                >
                  {/* Image container */}
                  <div
                    onClick={() => setSelectedProductId(product.id)}
                    className="relative bg-slate-100 h-52 flex items-center justify-center p-4 cursor-pointer overflow-hidden"
                  >
                    {product.image ? (
                      <img
                        src={product.image}
                        alt={product.name}
                        className="w-full h-full object-contain group-hover:scale-105 transition-transform duration-300"
                        loading="lazy"
                      />
                    ) : (
                      <div className="w-16 h-16 rounded-xl bg-slate-200 flex items-center justify-center text-slate-400 font-bold text-xs">
                        {initials}
                      </div>
                    )}

                    {/* Stock badge */}
                    <div className="absolute top-3 left-3">
                      {inStock ? (
                        <span className="inline-flex items-center gap-1 bg-emerald-600/90 backdrop-blur-xs text-white text-[10px] font-bold px-2 py-0.5 rounded-full shadow-xs">
                          <CheckCircle size={10} /> En Stock
                        </span>
                      ) : (
                        <span className="inline-flex items-center gap-1 bg-slate-800/90 backdrop-blur-xs text-white text-[10px] font-bold px-2 py-0.5 rounded-full shadow-xs">
                          <XCircle size={10} /> Agotado
                        </span>
                      )}
                    </div>

                    {/* Quick view button overlay */}
                    <div className="absolute inset-0 bg-slate-950/20 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                      <span className="bg-white text-slate-900 text-xs font-bold px-3 py-1.5 rounded-xl shadow-md flex items-center gap-1.5">
                        <Eye size={13} /> Ver Detalle
                      </span>
                    </div>
                  </div>

                  {/* Card Content */}
                  <div className="p-4 flex-1 flex flex-col justify-between space-y-3">
                    <div>
                      {/* Category & Tags */}
                      <div className="flex items-center justify-between gap-2 mb-1.5">
                        <span className="text-[11px] font-semibold text-slate-400 uppercase tracking-wider truncate">
                          {product.category}
                        </span>
                        {product.tags && product.tags.length > 0 && (
                          <span className="text-[9px] font-bold bg-red-50 text-red-700 px-1.5 py-0.5 rounded border border-red-200 shrink-0">
                            {product.tags[0]}
                          </span>
                        )}
                      </div>

                      {/* Product Name */}
                      <h3
                        onClick={() => setSelectedProductId(product.id)}
                        className="font-bold text-sm text-slate-900 line-clamp-2 leading-snug cursor-pointer hover:text-red-600 transition"
                      >
                        {product.name}
                      </h3>

                      <p className="font-mono text-[10px] text-slate-400 mt-1">
                        SKU: {product.code}
                      </p>
                    </div>

                    {/* Price & WhatsApp CTA */}
                    <div className="grid gap-2 border-t border-slate-100 pt-2">
                      <div>
                        <span className="text-[10px] font-semibold text-slate-400 uppercase block">
                          Precio Oficial
                        </span>
                        <span className="text-base font-black text-slate-900">
                          S/ {product.sellingPrice.toFixed(2)}
                        </span>
                      </div>

                      {business.whatsapp && <a
                        href={getWhatsAppLink(product)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={`inline-flex min-h-11 items-center justify-center gap-2 rounded-xl px-2 text-center text-sm font-semibold ${inStock ? 'bg-emerald-700 text-white hover:bg-emerald-800' : 'bg-slate-100 text-slate-800 hover:bg-slate-200'}`}
                        aria-label={`${inStock ? 'Comprar' : 'Consultar disponibilidad de'} ${product.name} por WhatsApp`}
                      >
                        <MessageCircle size={14} />
                        <span>{inStock ? 'Comprar por WhatsApp' : 'Consultar disponibilidad'}</span>
                      </a>}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </main>

      {/* Product Detail Modal */}
      {selectedProduct && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/70 backdrop-blur-xs"
          onClick={() => setSelectedProductId(null)}
        >
          <div
            className="max-h-[92dvh] w-full max-w-lg overflow-y-auto rounded-3xl border border-slate-200 bg-white shadow-2xl"
            onClick={e => e.stopPropagation()}
          >
            {/* Modal Image */}
            <div className="relative flex h-44 items-center justify-center bg-slate-100 p-4 sm:h-64 sm:p-6">
              {selectedProduct.image ? (
                <img
                  src={selectedProduct.image}
                  alt={selectedProduct.name}
                  className="w-full h-full object-contain"
                />
              ) : (
                <div className="text-slate-400 font-bold text-sm">{initials}</div>
              )}
              <button
                onClick={() => setSelectedProductId(null)}
                className="absolute top-4 right-4 p-2 rounded-full bg-white/80 hover:bg-white text-slate-700 shadow-md transition"
              >
                <X size={16} />
              </button>
            </div>

            {/* Modal Details */}
            <div className="p-6 space-y-4">
              <div>
                <div className="flex items-center gap-2 mb-1">
                  <span className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
                    {selectedProduct.category}
                  </span>
                  <span className="text-slate-300">•</span>
                  <span className="text-xs font-mono text-slate-500">
                    SKU: {selectedProduct.code}
                  </span>
                </div>
                <h2 className="text-lg font-black text-slate-900 leading-tight">
                  {selectedProduct.name}
                </h2>
              </div>

              {/* Tags */}
              {selectedProduct.tags && selectedProduct.tags.length > 0 && (
                <div className="flex flex-wrap gap-1.5">
                  {selectedProduct.tags.map(tag => (
                    <span
                      key={tag}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-slate-100 text-slate-700 border border-slate-200"
                    >
                      <Tag size={11} />
                      {tag}
                    </span>
                  ))}
                </div>
              )}

              {/* Availability & Price Box */}
              <div className="bg-slate-50 rounded-2xl p-4 border border-slate-200 flex items-center justify-between">
                <div>
                  <span className="text-xs font-semibold text-slate-500 block">
                    Disponibilidad:
                  </span>
                  {selectedProduct.stock > 0 ? (
                    <span className="text-sm font-bold text-emerald-700 flex items-center gap-1.5 mt-0.5">
                      <CheckCircle size={14} /> Disponible
                    </span>
                  ) : (
                    <span className="text-sm font-bold text-slate-500 flex items-center gap-1.5 mt-0.5">
                      <XCircle size={14} /> Agotado temporalmente
                    </span>
                  )}
                </div>

                <div className="text-right">
                  <span className="text-xs font-semibold text-slate-500 block">
                    Precio:
                  </span>
                  <span className="text-xl font-black text-slate-900">
                    S/ {selectedProduct.sellingPrice.toFixed(2)}
                  </span>
                </div>
              </div>

              {/* WhatsApp Button */}
              {business.whatsapp && <a
                href={getWhatsAppLink(selectedProduct)}
                target="_blank"
                rel="noopener noreferrer"
                className={`flex min-h-11 w-full items-center justify-center gap-2 rounded-xl px-3 text-sm font-semibold ${selectedProduct.stock > 0 ? 'bg-emerald-700 text-white hover:bg-emerald-800' : 'bg-slate-100 text-slate-800 hover:bg-slate-200'}`}
              >
                <MessageCircle size={18} />
                <span>{selectedProduct.stock > 0 ? 'Comprar por WhatsApp' : 'Consultar disponibilidad por WhatsApp'}</span>
              </a>}
            </div>
          </div>
        </div>
      )}

      {/* Client Footer */}
      <footer className="space-y-1 border-t border-slate-200 bg-white px-4 py-6 text-center text-sm text-slate-600">
        <p className="break-words font-semibold text-slate-800">{business.name}</p>
        {business.address && <p className="break-words">{business.address}</p>}
        {business.hours && <p className="break-words">{business.hours}</p>}
      </footer>
    </div>
  );
};
