import React, { useState, useEffect, useId, useRef } from 'react';
import { X, AlertCircle, Tag, Plus, Camera, Upload, Trash2 } from 'lucide-react';
import { Product } from '../types';
import { StorageService, DEFAULT_TAGS, DEFAULT_CATEGORIES } from '../services/storage';
import { compressImage } from '../services/images';
import { NumberField, readMoney, readWholeNumber } from './NumberField';
import { ProductGallery, ProductPhotoDialog } from './ProductGallery';
import { MAX_PRODUCT_PHOTOS, MAX_PRODUCT_PHOTO_DATA, productPhotos } from '../types/productPhotos';

interface ProductModalProps {
  isOpen: boolean;
  onClose: () => void;
  productToEdit: Product | null;
  initialCode: string;
  categories: string[];
  availableTags: string[];
  onSave: (productData: Omit<Product, 'id' | 'updatedAt'>, id?: string) => void | Promise<void>;
}

export const ProductModal: React.FC<ProductModalProps> = ({
  isOpen,
  onClose,
  productToEdit,
  initialCode,
  categories,
  availableTags,
  onSave,
}) => {
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [category, setCategory] = useState(categories[0] || DEFAULT_CATEGORIES[0]);
  const [selectedTags, setSelectedTags] = useState<string[]>([]);
  const [customTagInput, setCustomTagInput] = useState('');
  const priceAndStockId = useId();
  const [costInput, setCostInput] = useState('0');
  const [saleInput, setSaleInput] = useState('0');
  const [stockInput, setStockInput] = useState('0');
  const [minimumInput, setMinimumInput] = useState('3');
  const [unit, setUnit] = useState('Unidad');
  const [location, setLocation] = useState('');
  const [showInCatalog, setShowInCatalog] = useState(false);
  const [photos, setPhotos] = useState<string[]>([]);
  const [photoIndex, setPhotoIndex] = useState(0);
  const [photosExpanded, setPhotosExpanded] = useState(false);
  const [imageLoading, setImageLoading] = useState(false);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [cameraReady, setCameraReady] = useState(false);
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const imageRequest = useRef(0);

  useEffect(() => {
    imageRequest.current++;
    setImageLoading(false);
    setCameraOpen(false);
    setPhotoIndex(0);
    setPhotosExpanded(false);
    if (productToEdit) {
      setName(productToEdit.name);
      setCode(productToEdit.code);
      setCategory(productToEdit.category);
      setSelectedTags(productToEdit.tags || []);
      setCostInput(String(productToEdit.costPrice ?? 0));
      setSaleInput(String(productToEdit.sellingPrice));
      setStockInput(String(productToEdit.stock));
      setMinimumInput(String(productToEdit.minStock ?? 0));
      setUnit(productToEdit.unit || 'Unidad');
      setLocation(productToEdit.location || '');
      setShowInCatalog(productToEdit.showInCatalog !== false);
      setPhotos(productPhotos(productToEdit));
    } else {
      setName('');
      setCode(initialCode || StorageService.generateUniqueBarcode());
      setCategory(categories[0] || DEFAULT_CATEGORIES[0]);
      setSelectedTags(['Garantía Oficial', 'Nuevo Ingreso']);
      setCostInput('0');
      setSaleInput('0');
      setStockInput('0');
      setMinimumInput('3');
      setUnit('Unidad');
      setLocation('');
      setShowInCatalog(false);
      setPhotos([]);
    }
    setError('');
  }, [productToEdit, isOpen, initialCode]);

  useEffect(() => {
    if (!isOpen || !cameraOpen) return;
    let closed = false;
    let stream: MediaStream | undefined;
    setCameraReady(false);
    navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false })
      .then(next => {
        if (closed) { next.getTracks().forEach(track => track.stop()); return; }
        stream = next;
        if (videoRef.current) videoRef.current.srcObject = next;
      })
      .catch(() => {
        if (closed) return;
        setCameraOpen(false);
        setError('No se pudo abrir la cámara. Revisa los permisos o sube una imagen.');
      });
    return () => { closed = true; stream?.getTracks().forEach(track => track.stop()); };
  }, [isOpen, cameraOpen]);

  const appendPhotos = (added: string[]) => {
    const next = [...photos, ...added];
    if (next.length > MAX_PRODUCT_PHOTOS) {
      setError(`Puedes guardar hasta ${MAX_PRODUCT_PHOTOS} fotos por producto.`);
      return;
    }
    if (next.reduce((total, photo) => total + photo.length, 0) > MAX_PRODUCT_PHOTO_DATA) {
      setError('Estas fotos superan el tamaño permitido. Elige imágenes más ligeras.');
      return;
    }
    setPhotos(next);
    setPhotoIndex(photos.length);
  };

  const handleImageFiles = async (files: File[]) => {
    if (files.length + photos.length > MAX_PRODUCT_PHOTOS) {
      setError(`Puedes guardar hasta ${MAX_PRODUCT_PHOTOS} fotos por producto.`);
      return;
    }
    if (files.some(file => !file.type.startsWith('image/') || file.size > 15_000_000)) {
      setError('Elige imágenes JPG, PNG o WebP de hasta 15 MB por archivo.');
      return;
    }
    const request = ++imageRequest.current;
    setError('');
    setImageLoading(true);
    try {
      const compressed: string[] = [];
      for (const file of files) {
        if (request !== imageRequest.current) return;
        compressed.push(await compressImage(file));
      }
      if (request === imageRequest.current) appendPhotos(compressed);
    } catch {
      if (request === imageRequest.current) setError('No se pudieron procesar las fotos. Prueba con archivos JPG, PNG o WebP.');
    } finally {
      if (request === imageRequest.current) setImageLoading(false);
    }
  };

  const capturePhoto = () => {
    const video = videoRef.current;
    if (!video?.videoWidth) return;
    const canvas = document.createElement('canvas');
    const scale = Math.min(1, 400 / Math.max(video.videoWidth, video.videoHeight));
    canvas.width = Math.max(1, Math.round(video.videoWidth * scale));
    canvas.height = Math.max(1, Math.round(video.videoHeight * scale));
    const context = canvas.getContext('2d');
    if (!context) { setError('No se pudo capturar la foto.'); return; }
    context.drawImage(video, 0, 0, canvas.width, canvas.height);
    imageRequest.current++;
    setImageLoading(false);
    appendPhotos([canvas.toDataURL('image/jpeg', 0.78)]);
    setCameraOpen(false);
  };

  const handleFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files ?? []);
    if (files.length) void handleImageFiles(files);
    e.target.value = '';
  };

  const toggleTag = (tag: string) => {
    setSelectedTags(prev =>
      prev.includes(tag) ? prev.filter(t => t !== tag) : [...prev, tag]
    );
  };

  const addCustomTag = () => {
    const t = customTagInput.trim();
    if (t && !selectedTags.includes(t)) {
      setSelectedTags(prev => [...prev, t]);
      setCustomTagInput('');
    }
  };

  const costPrice = readMoney(costInput);
  const sellingPrice = readMoney(saleInput);
  const margin = sellingPrice !== null && sellingPrice > 0 && costPrice !== null && costPrice > 0
    ? (((sellingPrice - costPrice) / costPrice) * 100).toFixed(1)
    : null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving || imageLoading || cameraOpen) return;
    if (!name.trim()) { setError('El nombre del producto es obligatorio.'); return; }
    if (!code.trim()) { setError('El código SKU no puede estar vacío.'); return; }
    if (costPrice === null || sellingPrice === null) { setError('Ingresa precios válidos, con hasta dos decimales.'); return; }
    if (sellingPrice < costPrice) { setError('El precio de venta no puede ser menor al costo.'); return; }
    const stock = readWholeNumber(stockInput);
    const minStock = readWholeNumber(minimumInput);
    if (stock === null || minStock === null) { setError('Ingresa cantidades enteras de stock desde cero.'); return; }
    setError('');
    setSaving(true);
    try {
      await onSave(
        { name: name.trim(), code: code.trim(), category, tags: selectedTags, costPrice, sellingPrice, stock, minStock, unit, location: location.trim(), image: photos[0], additionalImages: photos.slice(1), showInCatalog },
        productToEdit?.id,
      );
      onClose();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'No se pudo guardar el producto.');
    } finally {
      setSaving(false);
    }
  };

  if (!isOpen) return null;

  const allDisplayTags = Array.from(new Set([...DEFAULT_TAGS, ...availableTags]));

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5"
      style={{ background: 'rgba(0,0,0,0.5)', backdropFilter: 'blur(4px)' }}
    >
      {/* Hidden file inputs */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        multiple
        className="hidden"
        onChange={handleFileInputChange}
      />

      {photosExpanded && photos.length > 0 && (
        <ProductPhotoDialog title={`${name || 'Producto'} · Foto ${photoIndex + 1} de ${photos.length}`} onClose={() => setPhotosExpanded(false)}>
          <div className="p-3 sm:p-5">
            <ProductGallery photos={photos} name={name || 'Producto'} index={photoIndex} onSelect={setPhotoIndex} />
          </div>
        </ProductPhotoDialog>
      )}
      <input
        ref={cameraInputRef}
        type="file"
        accept="image/*"
        capture="environment"
        className="hidden"
        onChange={handleFileInputChange}
      />

      <div
        className="w-full rounded-2xl shadow-2xl overflow-hidden flex flex-col"
        style={{
          maxWidth: 720,
          maxHeight: '95dvh',
          background: 'var(--surface)',
          border: '1px solid var(--border)',
        }}
      >
        {/* Header */}
        <div
          className="flex items-center justify-between px-6 py-4 flex-shrink-0"
          style={{ borderBottom: '1px solid var(--border)' }}
        >
          <div>
            <h2 style={{ fontSize: 16, fontWeight: 700, color: 'var(--text-primary)' }}>
              {productToEdit ? 'Editar Producto' : 'Registrar Nuevo Producto'}
            </h2>
            <p style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 2 }}>
              {productToEdit ? `SKU: ${productToEdit.code}` : 'Completa los datos del artículo tecnológico'}
            </p>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 transition-colors"
            style={{ color: 'var(--text-muted)', background: 'var(--surface-3)' }}
          >
            <X size={18} />
          </button>
        </div>

        {/* Scrollable body */}
        <form onSubmit={handleSubmit} className="overflow-y-auto flex-1">
          <div className="space-y-5 p-4 sm:space-y-6 sm:p-6">
            {cameraOpen && (
              <div className="rounded-lg bg-slate-950 p-3 text-white">
                <video ref={videoRef} autoPlay muted playsInline onLoadedData={() => setCameraReady(true)} className="mx-auto max-h-56 rounded" />
                <div className="mt-2 flex justify-center gap-3">
                  <button type="button" onClick={capturePhoto} disabled={!cameraReady} className="rounded bg-white px-3 py-2 text-sm text-slate-900 disabled:opacity-60">Capturar foto</button>
                  <button type="button" onClick={() => setCameraOpen(false)} className="px-3 py-2 text-sm">Cancelar cámara</button>
                </div>
              </div>
            )}

            {/* ===== TOP SECTION: Image + Basic Info ===== */}
            <div className="flex flex-col gap-4 sm:flex-row sm:gap-5">
              <div className="min-w-0 shrink-0 space-y-2 sm:w-64">
                <p className="text-sm font-semibold text-slate-900">Fotos del producto <span className="font-normal text-slate-600">({photos.length}/{MAX_PRODUCT_PHOTOS})</span></p>
                <ProductGallery photos={photos} name={name || 'Producto'} index={photoIndex} onSelect={setPhotoIndex} compact />
                {photos.length > 0 && (
                  <button type="button" onClick={() => setPhotosExpanded(true)} className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-700">
                    Ver foto completa
                  </button>
                )}
                {photos.length > 0 && (
                  <div className="flex items-center justify-between gap-2">
                    {photoIndex === 0 ? <span className="text-sm font-semibold text-slate-600">Foto de portada</span> : (
                      <button type="button" className="min-h-10 rounded-lg px-2 text-sm font-semibold text-red-700" disabled={imageLoading || cameraOpen || saving} onClick={() => {
                        setPhotos([photos[photoIndex], ...photos.filter((_, index) => index !== photoIndex)]);
                        setPhotoIndex(0);
                      }}>Usar como portada</button>
                    )}
                    <button type="button" aria-label="Eliminar foto actual" disabled={imageLoading || cameraOpen || saving} className="grid size-10 place-items-center rounded-lg text-red-700 hover:bg-red-50 disabled:opacity-50" onClick={() => {
                      setPhotos(photos.filter((_, index) => index !== photoIndex));
                      setPhotoIndex(Math.max(0, Math.min(photoIndex, photos.length - 2)));
                    }}><Trash2 size={17} /></button>
                  </div>
                )}
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    disabled={photos.length >= MAX_PRODUCT_PHOTOS || imageLoading || cameraOpen || saving}
                    className="flex min-h-11 items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-2 text-xs font-semibold text-slate-800 disabled:opacity-50"
                  >
                    <Upload size={14} />
                    Subir fotos
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setError('');
                      if (navigator.mediaDevices) setCameraOpen(true);
                      else cameraInputRef.current?.click();
                    }}
                    disabled={photos.length >= MAX_PRODUCT_PHOTOS || imageLoading || cameraOpen || saving}
                    className="flex min-h-11 items-center justify-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-2 text-xs font-semibold text-red-700 disabled:opacity-50"
                  >
                    <Camera size={12} />
                    Tomar foto
                  </button>
                </div>
                {imageLoading && <p role="status" className="text-xs text-slate-600">Preparando fotos…</p>}
              </div>

              {/* Name + Code + Category */}
              <div className="flex-1 space-y-3 min-w-0">
                <div>
                  <label className="field-label" style={{ display: 'block', fontSize: 11, fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 5, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                    Nombre del Producto *
                  </label>
                  <input
                    value={name}
                    onChange={e => setName(e.target.value)}
                    placeholder="Ej: Tablet Samsung Galaxy A9+"
                    className="w-full rounded-lg px-3 py-2.5 text-sm font-medium transition"
                    style={{
                      border: '1px solid var(--border)',
                      background: 'var(--surface-2)',
                      color: 'var(--text-primary)',
                      outline: 'none',
                    }}
                    required
                  />
                </div>

                <div className="grid grid-cols-1 gap-3 min-[360px]:grid-cols-2">
                  <div>
                    <label style={{ display: 'block', fontSize: 11, fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 5, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                      Código / SKU *
                    </label>
                    <input
                      value={code}
                      onChange={e => setCode(e.target.value)}
                      placeholder="MST-00001"
                      className="w-full rounded-lg px-3 py-2.5 text-sm font-mono font-medium transition"
                      style={{
                        border: '1px solid var(--border)',
                        background: 'var(--surface-2)',
                        color: 'var(--text-primary)',
                        outline: 'none',
                      }}
                      required
                    />
                  </div>
                  <div>
                    <label style={{ display: 'block', fontSize: 11, fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 5, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                      Categoría
                    </label>
                    <select
                      value={category}
                      onChange={e => setCategory(e.target.value)}
                      className="w-full rounded-lg px-3 py-2.5 text-sm font-medium transition cursor-pointer"
                      style={{
                        border: '1px solid var(--border)',
                        background: 'var(--surface-2)',
                        color: 'var(--text-primary)',
                        outline: 'none',
                      }}
                    >
                      {(categories.length > 0 ? categories : DEFAULT_CATEGORIES).map(c => (
                        <option key={c} value={c}>{c}</option>
                      ))}
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 min-[360px]:grid-cols-2">
                  <div>
                    <label style={{ display: 'block', fontSize: 11, fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 5, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                      Unidad de Medida
                    </label>
                    <select
                      value={unit}
                      onChange={e => setUnit(e.target.value)}
                      className="w-full rounded-lg px-3 py-2.5 text-sm font-medium transition cursor-pointer"
                      style={{
                        border: '1px solid var(--border)',
                        background: 'var(--surface-2)',
                        color: 'var(--text-primary)',
                        outline: 'none',
                      }}
                    >
                      {['Unidad', 'Kit', 'Pack', 'Set', 'Caja', 'Par'].map(u => (
                        <option key={u} value={u}>{u}</option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label style={{ display: 'block', fontSize: 11, fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 5, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                      Ubicación en Almacén
                    </label>
                    <input
                      value={location}
                      onChange={e => setLocation(e.target.value)}
                      placeholder="Ej: Estante A-2, Vitrina 1"
                      className="w-full rounded-lg px-3 py-2.5 text-sm font-medium transition"
                      style={{
                        border: '1px solid var(--border)',
                        background: 'var(--surface-2)',
                        color: 'var(--text-primary)',
                        outline: 'none',
                      }}
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* ===== PRICING ===== */}
            <div>
              <p style={{ fontSize: 11, fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 10, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                Precios
              </p>
              <div className="grid grid-cols-2 gap-3">
                <div
                  className="rounded-xl p-4"
                  style={{ background: 'var(--surface-3)', border: '1px solid var(--border)' }}
                >
                  <label htmlFor={`${priceAndStockId}-cost`} style={{ fontSize: 11, fontWeight: 600, color: 'var(--text-secondary)', display: 'block', marginBottom: 6 }}>
                    Costo de Compra (S/)
                  </label>
                  <NumberField
                    id={`${priceAndStockId}-cost`}
                    decimal
                    value={costInput}
                    onValueChange={setCostInput}
                    className="w-full rounded-lg px-3 py-2 text-base font-bold transition"
                    style={{ border: '1px solid var(--border)', background: 'var(--surface)', color: 'var(--text-primary)', outline: 'none' }}
                  />
                </div>
                <div
                  className="rounded-xl p-4"
                  style={{ background: '#fef2f2', border: '1px solid #fecaca' }}
                >
                  <label htmlFor={`${priceAndStockId}-sale`} style={{ fontSize: 11, fontWeight: 600, color: '#991b1b', display: 'block', marginBottom: 6 }}>
                    Precio de Venta (S/)
                  </label>
                  <NumberField
                    id={`${priceAndStockId}-sale`}
                    decimal
                    value={saleInput}
                    onValueChange={setSaleInput}
                    className="w-full rounded-lg px-3 py-2 text-base font-bold transition"
                    style={{ border: '1px solid #fecaca', background: 'var(--surface)', color: '#991b1b', outline: 'none' }}
                  />
                </div>
              </div>
              {margin !== null && (
                <div
                  className="mt-2 rounded-lg px-3 py-2 text-xs font-semibold text-center"
                  style={{ background: parseFloat(margin) >= 15 ? '#f0fdf4' : '#fff7ed', color: parseFloat(margin) >= 15 ? '#15803d' : '#c2410c' }}
                >
                  Margen de ganancia: <strong>{margin}%</strong>{' '}
                  ({parseFloat(margin) >= 15 ? '✓ Saludable' : parseFloat(margin) >= 0 ? '⚠ Bajo' : '✗ Negativo'})
                </div>
              )}
            </div>

            {/* ===== STOCK ===== */}
            <div>
              <p style={{ fontSize: 11, fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 10, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                Control de Stock
              </p>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor={`${priceAndStockId}-stock`} style={{ fontSize: 11, fontWeight: 600, color: 'var(--text-secondary)', display: 'block', marginBottom: 5 }}>
                    Stock Inicial
                  </label>
                  <NumberField
                    id={`${priceAndStockId}-stock`}
                    value={stockInput}
                    onValueChange={setStockInput}
                    className="w-full rounded-lg px-3 py-2.5 text-base font-bold transition"
                    style={{ border: '1px solid var(--border)', background: 'var(--surface-2)', color: 'var(--text-primary)', outline: 'none' }}
                  />
                </div>
                <div>
                  <label htmlFor={`${priceAndStockId}-minimum`} style={{ fontSize: 11, fontWeight: 600, color: 'var(--text-secondary)', display: 'block', marginBottom: 5 }}>
                    Stock Mínimo (alerta)
                  </label>
                  <NumberField
                    id={`${priceAndStockId}-minimum`}
                    value={minimumInput}
                    onValueChange={setMinimumInput}
                    className="w-full rounded-lg px-3 py-2.5 text-base font-bold transition"
                    style={{ border: '1px solid var(--border)', background: 'var(--surface-2)', color: 'var(--text-primary)', outline: 'none' }}
                  />
                </div>
              </div>
            </div>

            <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm text-slate-900">
              <input
                type="checkbox"
                checked={showInCatalog}
                onChange={event => setShowInCatalog(event.target.checked)}
                className="mt-0.5 size-4 accent-red-700"
              />
              <span>
                <span className="block font-semibold">Mostrar en el catálogo de clientes</span>
                <span className="mt-0.5 block text-xs text-slate-600">Los clientes podrán ver este producto y su precio de venta.</span>
              </span>
            </label>

            {/* ===== TAGS ===== */}
            <div>
              <p style={{ fontSize: 11, fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 10, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                Etiquetas del Producto
              </p>
              <div className="flex flex-wrap gap-1.5 mb-3">
                {allDisplayTags.map(tag => {
                  const active = selectedTags.includes(tag);
                  return (
                    <button
                      key={tag}
                      type="button"
                      onClick={() => toggleTag(tag)}
                      className="px-2.5 py-1 rounded-full text-xs font-semibold transition-all"
                      style={{
                        background: active ? 'var(--accent)' : 'var(--surface-3)',
                        color: active ? '#fff' : 'var(--text-secondary)',
                        border: active ? '1px solid var(--accent)' : '1px solid var(--border)',
                      }}
                    >
                      {active && <span className="mr-1">✓</span>}
                      {tag}
                    </button>
                  );
                })}
              </div>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={customTagInput}
                  onChange={e => setCustomTagInput(e.target.value)}
                  onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); addCustomTag(); } }}
                  placeholder="Nueva etiqueta personalizada..."
                  className="flex-1 rounded-lg px-3 py-2 text-xs font-medium transition"
                  style={{ border: '1px solid var(--border)', background: 'var(--surface-2)', color: 'var(--text-primary)', outline: 'none' }}
                />
                <button
                  type="button"
                  onClick={addCustomTag}
                  className="rounded-lg px-3 py-2 text-xs font-bold flex items-center gap-1 transition"
                  style={{ background: 'var(--surface-3)', border: '1px solid var(--border)', color: 'var(--text-secondary)' }}
                >
                  <Plus size={13} /> Agregar
                </button>
              </div>
              {selectedTags.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-1">
                  {selectedTags.map(t => (
                    <span
                      key={t}
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold"
                      style={{ background: '#f1f5f9', color: '#475569', border: '1px solid #e2e8f0' }}
                    >
                      <Tag size={9} />
                      {t}
                      <button type="button" onClick={() => toggleTag(t)} style={{ color: '#94a3b8' }} className="hover:text-red-500">×</button>
                    </span>
                  ))}
                </div>
              )}
            </div>

            {/* Error */}
            {error && (
              <div
                className="flex items-center gap-2 rounded-lg px-3 py-2.5 text-sm"
                style={{ background: '#fef2f2', border: '1px solid #fecaca', color: '#dc2626' }}
              >
                <AlertCircle size={14} className="flex-shrink-0" />
                {error}
              </div>
            )}
          </div>

          {/* Footer */}
          <div
            className="flex items-center justify-end gap-3 px-5 sm:px-6 py-4 flex-shrink-0"
            style={{ borderTop: '1px solid var(--border)', background: 'var(--surface-2)' }}
          >
            <button
              type="button"
              onClick={onClose}
              className="px-5 py-2.5 rounded-lg text-sm font-semibold transition"
              style={{ background: 'var(--surface)', border: '1px solid var(--border)', color: 'var(--text-secondary)' }}
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving || imageLoading || cameraOpen}
              className="px-6 py-2.5 rounded-lg text-sm font-bold text-white transition disabled:opacity-60"
              style={{ background: 'var(--accent)' }}
            >
              {saving ? 'Guardando…' : productToEdit ? 'Guardar Cambios' : 'Registrar Producto'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
