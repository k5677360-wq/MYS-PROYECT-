import React, { useEffect, useMemo, useState } from 'react';
import { ArrowDown, ArrowLeft, ArrowUpRight, Camera, Clock3, MapPin, MessageCircle, ScanSearch, Search, Share2, ShoppingBag, X } from 'lucide-react';
import { Product } from '../types';
import { BusinessProfile, DEFAULT_BUSINESS } from '../types/business';
import { businessForCatalog, whatsAppLink } from '../services/business';
import { StorageService } from '../services/storage';
import { ProductGallery, ProductPhotoDialog } from './ProductGallery';

interface ClientCatalogViewProps {
  products: Product[];
  savedBusiness?: BusinessProfile | null;
  categories: string[];
  loading: boolean;
  error: string;
  onBackToAdmin?: () => void;
}

const priceFormat = new Intl.NumberFormat('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const normalize = (value: string) => value.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
const frame = 'mx-auto w-full max-w-[80rem] px-4 sm:px-8 lg:px-12';

export function ClientCatalogView({ products, savedBusiness, categories, loading, error, onBackToAdmin }: ClientCatalogViewProps) {
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('all');
  const [selectedProductId, setSelectedProductId] = useState<string>();
  const [photoIndex, setPhotoIndex] = useState(0);
  const [gallery, setGallery] = useState<{ id: string; photos?: string[]; failed?: boolean }>();
  const [galleryRetry, setGalleryRetry] = useState(0);
  const [shareStatus, setShareStatus] = useState('');

  const business = businessForCatalog(savedBusiness);
  const logo = business.logo || (business.name === DEFAULT_BUSINESS.name ? '/logo.png' : '');
  const initials = business.name.split(/\s+/).slice(0, 2).map(word => word[0]).join('').toUpperCase();
  const featured = products.find(product => product.image && product.stock > 0) ?? products.find(product => product.image);
  const selectedProduct = products.find(product => product.id === selectedProductId);
  const photoCount = selectedProduct?.photoCount ?? (selectedProduct?.image ? 1 : 0);
  const selectedGallery = photoCount > 1 && gallery?.id === selectedProduct?.id ? gallery : undefined;
  const selectedPhotos = selectedGallery?.photos ?? (selectedProduct?.image ? [selectedProduct.image] : []);

  useEffect(() => {
    const previousTitle = document.title;
    document.title = business.name + ' | Catálogo';
    return () => { document.title = previousTitle; };
  }, [business.name]);

  useEffect(() => {
    if (!selectedProductId || !selectedProduct || photoCount < 2) return;
    const controller = new AbortController();
    void StorageService.getPublicProductPhotos(selectedProductId, controller.signal).then(photos => {
      if (!controller.signal.aborted) setGallery({ id: selectedProductId, photos });
    }).catch(() => {
      if (!controller.signal.aborted) setGallery({ id: selectedProductId, failed: true });
    });
    return () => controller.abort();
  }, [selectedProductId, selectedProduct, photoCount, galleryRetry]);

  useEffect(() => {
    if (selectedProductId && !selectedProduct) setSelectedProductId(undefined);
  }, [selectedProductId, selectedProduct]);

  const filtered = useMemo(() => {
    const terms = normalize(search.trim()).split(/\s+/).filter(Boolean);
    return products.filter(product => {
      const matchesCategory = selectedCategory === 'all' || product.category === selectedCategory;
      const text = normalize([product.name, product.code, product.category, ...(product.tags ?? [])].join(' '));
      return matchesCategory && terms.every(term => text.includes(term));
    });
  }, [products, search, selectedCategory]);

  const openProduct = (id: string) => {
    setGallery(undefined);
    setPhotoIndex(0);
    setSelectedProductId(id);
  };

  const handleShare = async () => {
    const url = new URL('/catalogo', window.location.origin).href;
    try {
      if (navigator.share) {
        await navigator.share({ title: business.name + ' | Catálogo', url });
      } else {
        await navigator.clipboard.writeText(url);
        setShareStatus('Enlace copiado');
      }
    } catch (cause) {
      if (!(cause instanceof Error && cause.name === 'AbortError')) setShareStatus('Copia la dirección desde el navegador.');
    }
  };

  const purchaseLink = (product: Product) => {
    const item = product.name + ' (SKU: ' + product.code + ') por S/ ' + product.sellingPrice.toFixed(2);
    const message = product.stock > 0 ? 'Quiero comprar ' + item + '.' : '¿Cuándo volverá a estar disponible ' + item + '?';
    return whatsAppLink(business.whatsapp, 'Hola, ' + business.name + '. ' + message);
  };
  const contactLink = business.whatsapp ? whatsAppLink(business.whatsapp, 'Hola, ' + business.name + '. Quisiera consultar sobre sus productos.') : '';
  const stockLabel = (product: Product) => product.stock > 0 ? 'Disponible' : 'Agotado';
  const price = (product: Product) => 'S/ ' + priceFormat.format(product.sellingPrice);
  const purchaseButton = (product: Product) => business.whatsapp && (
    <a href={purchaseLink(product)} target="_blank" rel="noopener noreferrer"
      aria-label={(product.stock > 0 ? 'Comprar ' : 'Consultar disponibilidad de ') + product.name + ' por WhatsApp'}
      className={'inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-xl px-3 text-center text-sm font-semibold transition-colors ' + (product.stock > 0 ? 'bg-[#176445] text-white hover:bg-[#114e35]' : 'bg-slate-100 text-slate-800 hover:bg-slate-200')}>
      <MessageCircle size={17} aria-hidden="true" className="shrink-0" />
      {product.stock > 0 ? 'Comprar por WhatsApp' : 'Consultar disponibilidad'}
    </a>
  );

  return (
    <div className="flex min-h-dvh flex-col bg-[#f8f7f4] text-[#202034]">
      <header className="sticky top-0 z-30 border-b border-[#e7e4df] bg-[#f8f7f4]/95 backdrop-blur-sm">
        <div className={frame + ' flex min-h-[4.5rem] items-center justify-between gap-2 sm:min-h-24'}>
          <div className="flex min-w-0 items-center gap-3">
            <div aria-hidden="true" className="grid size-12 shrink-0 place-items-center overflow-hidden rounded-xl bg-white font-bold shadow-sm sm:size-16">
              {logo ? <img src={logo} alt="" className="size-full object-contain" /> : initials}
            </div>
            <span title={business.name} className="truncate text-2xl font-black tracking-tight sm:text-3xl">{business.name}</span>
          </div>
          <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
            <button type="button" onClick={() => { void handleShare(); }} aria-label="Compartir catálogo" className="inline-flex min-h-11 items-center gap-2 rounded-full border border-[#dedbd5] bg-white px-3 text-sm font-semibold hover:border-[#ac3029] sm:px-4">
              <Share2 size={16} aria-hidden="true" />
              <span className={onBackToAdmin ? 'hidden sm:inline' : ''}>{shareStatus === 'Enlace copiado' ? 'Copiado' : 'Compartir'}</span>
            </button>
            {onBackToAdmin && <button type="button" onClick={onBackToAdmin} aria-label="Volver al inventario" className="inline-flex min-h-11 items-center gap-2 rounded-full bg-[#242335] px-3 text-sm font-semibold text-white hover:bg-[#3a384e]"><ArrowLeft size={17} /><span className="hidden sm:inline">Volver</span></button>}
            <span role="status" className="sr-only">{shareStatus}</span>
          </div>
        </div>
      </header>

      <main className={frame + ' flex-1 pb-10 pt-4 sm:pb-16 sm:pt-7'}>
        <section className={'grid overflow-hidden rounded-[1.65rem] bg-[#252438] text-white shadow-sm lg:min-h-[22rem] ' + (featured?.image ? 'lg:grid-cols-[1.1fr_.9fr]' : '')}>
          <div className="flex min-w-0 flex-col items-start justify-center px-5 py-7 sm:px-9 sm:py-10 lg:px-12">
            <h1 className="max-w-[19ch] break-words text-[clamp(1.9rem,5vw,3.45rem)] font-black leading-[1.05] tracking-[-.055em]">{business.catalogTitle}</h1>
            {business.description && <p className="mt-3 max-w-lg whitespace-pre-line break-words text-sm leading-relaxed text-[#e0deed] sm:mt-4 sm:text-base">{business.description}</p>}
            <a href="#productos" className="mt-5 inline-flex min-h-11 items-center gap-2 rounded-full bg-[#bc392e] px-4 text-sm font-bold text-white hover:bg-[#a82d25] sm:mt-7 sm:px-5">
              Ver productos <ArrowDown size={17} aria-hidden="true" />
            </a>
          </div>
          {featured?.image && (
            <button type="button" onClick={() => openProduct(featured.id)} aria-label={'Ver detalle de ' + featured.name} className="group relative isolate min-h-32 w-full overflow-hidden bg-[#d4cbc1] text-left sm:min-h-44 lg:min-h-full">
              <img src={featured.image} alt="" fetchPriority="high" className="absolute inset-0 size-full object-cover motion-safe:transition-transform motion-safe:duration-500 motion-safe:group-hover:scale-105" />
              <span className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/15 to-transparent" />
              <span className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-4 p-4 sm:p-6">
                <span className="min-w-0">
                  <span className="block text-xs font-semibold text-white/90">{featured.category}</span>
                  <span className="mt-0.5 line-clamp-2 text-sm font-bold text-white sm:text-base">{featured.name}</span>
                </span>
                <span className="grid size-10 shrink-0 place-items-center rounded-full bg-white text-[#242335]"><ArrowUpRight size={19} aria-hidden="true" /></span>
              </span>
            </button>
          )}
        </section>

        <section id="productos" className="mt-7 scroll-mt-24 sm:mt-11" aria-labelledby="catalog-products-title">
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 id="catalog-products-title" className="text-2xl font-black tracking-tight sm:text-4xl">Productos</h2>
              {!loading && <p role="status" className="mt-1 text-sm text-slate-600">{filtered.length} {filtered.length === 1 ? 'producto' : 'productos'}</p>}
            </div>
            <div className="relative w-full sm:max-w-sm">
              <Search size={20} className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-slate-500" aria-hidden="true" />
              <input
                type="search" aria-label="Buscar productos" value={search} onChange={event => setSearch(event.target.value)} placeholder="Buscar por nombre o SKU"
                className="min-h-12 w-full rounded-full border border-[#dedbd5] bg-white pl-11 pr-12 text-base text-[#202034] placeholder:text-slate-500 focus-visible:outline-[#ac3029]"
              />
              {search && <button type="button" aria-label="Limpiar búsqueda" onClick={() => setSearch('')} className="absolute right-1 top-1/2 grid size-10 -translate-y-1/2 place-items-center rounded-full bg-white hover:bg-slate-100"><X size={17} /></button>}
            </div>
          </div>

          <div className="-mx-1 mt-4 flex items-center gap-2 overflow-x-auto p-1 pb-2 [scrollbar-width:none] sm:flex-wrap [&::-webkit-scrollbar]:hidden" role="group" aria-label="Filtrar por categoría">
            {[{ value: 'all', label: 'Todos' }, ...categories.map(category => ({ value: category, label: category }))].map(({ value, label }) => (
              <button key={value} type="button" aria-pressed={selectedCategory === value} onClick={() => setSelectedCategory(value)}
                className={'min-h-11 shrink-0 rounded-full border px-4 text-sm font-semibold transition-colors ' + (selectedCategory === value ? 'border-[#252438] bg-[#252438] text-white' : 'border-[#dedbd5] bg-white text-slate-700 hover:border-[#ac3029]')}>
                {label}
              </button>
            ))}
          </div>

          {error && <p role="alert" className="mt-4 rounded-xl bg-red-50 p-3 text-sm text-red-800">{error}</p>}
          {loading ? <p role="status" className="py-12 text-center text-sm text-slate-600">Cargando catálogo…</p> : !filtered.length && (!error || products.length > 0) ? (
            <div className="mt-4 rounded-2xl border border-[#e7e4df] bg-white px-5 py-10 text-center">
              <ShoppingBag size={29} className="mx-auto text-slate-500" aria-hidden="true" />
              <p className="mt-3 font-semibold">{products.length ? 'No encontramos productos con esos filtros.' : 'Aún no hay productos en el catálogo.'}</p>
              {products.length > 0 && <button type="button" className="mt-4 min-h-11 rounded-full bg-[#252438] px-4 text-sm font-semibold text-white" onClick={() => { setSearch(''); setSelectedCategory('all'); }}>Ver todos los productos</button>}
            </div>
          ) : (
            <div className="mt-4 grid grid-cols-1 gap-4 min-[540px]:grid-cols-2 sm:gap-5 lg:grid-cols-3">
              {filtered.map(product => (
                <article key={product.id} className="flex min-w-0 flex-col overflow-hidden rounded-[1.4rem] border border-[#e7e4df] bg-white shadow-sm">
                  <div className="relative">
                    <button type="button" onClick={() => openProduct(product.id)} aria-label={'Ver fotos y detalle de ' + product.name}
                      className="group relative grid h-52 w-full place-items-center overflow-hidden bg-[#efeeeb] focus-visible:outline-offset-[-3px] sm:h-60">
                      {product.image ? <img src={product.image} alt="" loading="lazy" className="size-full object-contain motion-safe:transition-transform motion-safe:duration-300 motion-safe:group-hover:scale-105" /> : <ShoppingBag size={38} className="text-slate-400" aria-hidden="true" />}
                      <span className="absolute bottom-3 right-3 grid size-10 place-items-center rounded-full border border-white/80 bg-white text-[#252438] shadow-sm"><ScanSearch size={18} aria-hidden="true" /></span>
                      {(product.photoCount ?? 0) > 1 && <span className="absolute bottom-3 left-3 flex items-center gap-1.5 rounded-full bg-slate-950/80 px-2.5 py-1.5 text-xs font-semibold text-white"><Camera size={13} />{product.photoCount} fotos</span>}
                    </button>
                    <span className={'pointer-events-none absolute left-3 top-3 inline-flex items-center gap-1.5 rounded-full px-2.5 py-1.5 text-xs font-semibold ' + (product.stock > 0 ? 'bg-[#eaf8ef] text-[#165b3e]' : 'bg-white text-slate-700')}>
                      <span className={'size-1.5 rounded-full ' + (product.stock > 0 ? 'bg-[#258358]' : 'bg-slate-500')} />{stockLabel(product)}
                    </span>
                  </div>
                  <div className="flex flex-1 flex-col p-4 sm:p-5">
                    <p className="mb-1 text-xs font-semibold text-[#9b3029]">{product.category}</p>
                    <h3 className="mb-3 line-clamp-2 break-words text-base font-bold leading-tight sm:text-lg" title={product.name}>{product.name}</h3>
                    <p className="mt-auto text-xl font-black tabular-nums tracking-tight sm:text-2xl">{price(product)}</p>
                    {business.whatsapp && <div className="mt-3">{purchaseButton(product)}</div>}
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      </main>

      {selectedProduct && (
        <ProductPhotoDialog title={selectedProduct.name} onClose={() => setSelectedProductId(undefined)}>
          <div className="grid gap-5 p-4 sm:p-6 md:grid-cols-[1.25fr_1fr]">
            <div className="min-w-0">
              <ProductGallery photos={selectedPhotos} name={selectedProduct.name} index={photoIndex} onSelect={setPhotoIndex} />
              {photoCount > 1 && !selectedGallery && <p role="status" className="mt-2 text-center text-xs text-slate-600">Cargando fotos…</p>}
              {selectedGallery?.failed && <div className="mt-2 flex items-center justify-between gap-2 text-sm text-slate-700"><span>No se pudieron cargar las demás fotos.</span><button type="button" className="min-h-11 font-semibold text-red-700" onClick={() => { setGallery(undefined); setGalleryRetry(attempt => attempt + 1); }}>Reintentar</button></div>}
            </div>
            <div className="flex min-w-0 flex-col justify-center">
              <p className="text-sm font-semibold text-[#9b3029]">{selectedProduct.category}</p>
              <p className="mt-1 break-all font-mono text-xs text-slate-600">SKU: {selectedProduct.code}</p>
              <p className="mt-5 text-3xl font-black tabular-nums tracking-tight">{price(selectedProduct)}</p>
              <p className={'mb-4 mt-1 text-sm font-semibold ' + (selectedProduct.stock > 0 ? 'text-[#165b3e]' : 'text-slate-600')}>{stockLabel(selectedProduct)}</p>
              {purchaseButton(selectedProduct)}
            </div>
          </div>
        </ProductPhotoDialog>
      )}

      <footer className="border-t border-[#e7e4df] bg-white">
        <div className={frame + ' flex flex-wrap items-center justify-between gap-5 py-6 sm:py-8'}>
          <div className="min-w-0 space-y-1">
            <p className="break-words text-lg font-black tracking-tight">{business.name}</p>
            {business.address && <p className="flex gap-2 break-words text-sm text-slate-600"><MapPin size={16} className="mt-0.5 shrink-0" aria-hidden="true" />{business.address}</p>}
            {business.hours && <p className="flex gap-2 break-words text-sm text-slate-600"><Clock3 size={16} className="mt-0.5 shrink-0" aria-hidden="true" />{business.hours}</p>}
          </div>
          {contactLink && <a href={contactLink} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center gap-2 rounded-full border border-[#b6d9c7] bg-[#edf7f1] px-4 text-sm font-semibold text-[#165b3e] hover:bg-[#dcefe3]"><MessageCircle size={17} /> Contactar por WhatsApp</a>}
        </div>
      </footer>
    </div>
  );
}
