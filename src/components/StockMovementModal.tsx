import React, { useState, useEffect, useId, useMemo, useRef } from 'react';
import { X, Search, ArrowDownLeft, ArrowUpRight, RotateCcw, AlertOctagon, AlertCircle } from 'lucide-react';
import { Product, MovementType } from '../types';
import { NumberField, readWholeNumber } from './NumberField';

interface StockMovementModalProps {
  isOpen: boolean;
  onClose: () => void;
  products: Product[];
  initialProductId?: string;
  onConfirm: (productId: string, type: MovementType, quantity: number, reason: string) => void | Promise<void>;
}

const normalizeSearch = (value: string) => value.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');

export const StockMovementModal: React.FC<StockMovementModalProps> = ({
  isOpen,
  onClose,
  products,
  initialProductId,
  onConfirm,
}) => {
  const [selectedProductId, setSelectedProductId] = useState<string>('');
  const [productSearch, setProductSearch] = useState('');
  const searchId = useId();
  const selectId = useId();
  const resultId = useId();
  const quantityId = useId();
  const searchRef = useRef<HTMLInputElement>(null);
  const [type, setType] = useState<MovementType>('ENTRADA');
  const [quantityInput, setQuantityInput] = useState('1');
  const [reason, setReason] = useState<string>('');
  const [error, setError] = useState<string>('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setSelectedProductId(initialProductId ?? '');
    setProductSearch('');
    setQuantityInput('1');
    setReason('');
    setError('');
    searchRef.current?.focus();
  }, [isOpen, initialProductId]);

  const searchableProducts = useMemo(() => products.map(product => ({
    product,
    text: normalizeSearch(`${product.name} ${product.code}`),
  })), [products]);
  const query = normalizeSearch(productSearch.trim());
  const matches = useMemo(() => {
    const terms = query.split(/\s+/).filter(Boolean);
    return searchableProducts.filter(({ text }) => terms.every(term => text.includes(term))).map(({ product }) => product);
  }, [query, searchableProducts]);

  if (!isOpen) return null;

  const currentProduct = matches.find(p => p.id === selectedProductId);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (saving) return;
    if (!currentProduct) {
      setError('Debes seleccionar un producto válido');
      return;
    }
    const quantity = readWholeNumber(quantityInput, 1, 100_000);
    if (quantity === null) {
      setError('Ingresa una cantidad entera entre 1 y 100 000.');
      return;
    }
    if ((type === 'SALIDA' || type === 'MERMA') && quantity > currentProduct.stock) {
      setError(`Stock insuficiente: solo hay ${currentProduct.stock} unidades disponibles.`);
      return;
    }

    setSaving(true);
    try {
      await onConfirm(
        currentProduct.id,
        type,
        quantity,
        reason.trim() || (type === 'ENTRADA' ? 'Compra' : type === 'SALIDA' ? 'Venta' : '')
      );
      onClose();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'No se pudo registrar el movimiento.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4"
      style={{ background: 'rgba(0,0,0,0.5)', backdropFilter: 'blur(3px)' }}
    >
      <div
        className="max-h-[95dvh] w-full overflow-y-auto rounded-2xl shadow-xl"
        style={{
          maxWidth: 440,
          background: 'var(--surface)',
          border: '1px solid var(--border)',
        }}
      >
        {/* Header */}
        <div
          className="flex items-center justify-between px-6 py-4"
          style={{ borderBottom: '1px solid var(--border)' }}
        >
          <div>
            <h2 style={{ fontSize: 16, fontWeight: 700, color: 'var(--text-primary)' }}>
              Registrar Movimiento
            </h2>
            <p style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 2 }}>
              Ajusta el stock y deja constancia en el Kardex
            </p>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 rounded-lg transition-colors"
            style={{ color: 'var(--text-muted)', background: 'var(--surface-3)' }}
          >
            <X size={16} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 p-4 sm:p-6">
          {error && (
            <div
              className="p-3 rounded-lg text-xs flex items-center gap-2"
              style={{ background: '#fef2f2', border: '1px solid #fecaca', color: '#dc2626' }}
            >
              <AlertCircle size={14} className="shrink-0" />
              <span className="font-semibold">{error}</span>
            </div>
          )}

          {/* Product selector */}
          <div>
            <label
              htmlFor={searchId}
              style={{
                display: 'block',
                fontSize: 11,
                fontWeight: 600,
                color: 'var(--text-secondary)',
                marginBottom: 6,
                textTransform: 'uppercase',
                letterSpacing: '0.05em',
              }}
            >
              Buscar producto
            </label>
            <div className="relative mb-2">
              <Search size={15} aria-hidden="true" className="pointer-events-none absolute left-3 top-2.5 text-slate-500" />
              <input
                ref={searchRef}
                id={searchId}
                type="search"
                value={productSearch}
                placeholder="Nombre, SKU o código de barras"
                autoComplete="off"
                aria-controls={selectId}
                aria-describedby={resultId}
                disabled={saving}
                className="min-h-11 w-full rounded-lg border border-slate-300 bg-white py-2 pl-9 pr-3 text-base text-slate-900 focus:border-red-700 focus:outline-none sm:text-sm"
                onChange={event => {
                  setProductSearch(event.target.value);
                  setSelectedProductId('');
                  setError('');
                }}
                onKeyDown={event => {
                  if (event.key !== 'Enter') return;
                  event.preventDefault();
                  if (!query) return;
                  const exactCode = matches.find(product => normalizeSearch(product.code) === query);
                  const match = exactCode ?? (matches.length === 1 ? matches[0] : undefined);
                  if (match) {
                    setSelectedProductId(match.id);
                    setError('');
                  }
                }}
              />
            </div>
            <label htmlFor={selectId} className="sr-only">Producto para el movimiento</label>
            <select
              id={selectId}
              value={currentProduct?.id ?? ''}
              aria-describedby={resultId}
              disabled={saving || matches.length === 0}
              onChange={event => { setSelectedProductId(event.target.value); setError(''); }}
              className="w-full text-xs font-semibold px-3 py-2.5 rounded-lg transition cursor-pointer"
              style={{
                border: '1px solid var(--border)',
                background: 'var(--surface-2)',
                color: 'var(--text-primary)',
                outline: 'none',
              }}
            >
              <option value="">Selecciona un producto</option>
              {matches.map(p => (
                <option key={p.id} value={p.id}>
                  {p.name} · {p.code} · Stock: {p.stock}
                </option>
              ))}
            </select>
            <p id={resultId} role="status" className="mt-1 text-xs text-slate-500">
              {matches.length ? `${matches.length} ${matches.length === 1 ? 'producto' : 'productos'}` : 'No se encontraron productos.'}
            </p>
          </div>

          {/* Movement Type Buttons */}
          <div>
            <label
              style={{
                display: 'block',
                fontSize: 11,
                fontWeight: 600,
                color: 'var(--text-secondary)',
                marginBottom: 6,
                textTransform: 'uppercase',
                letterSpacing: '0.05em',
              }}
            >
              Tipo de Movimiento
            </label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setType('ENTRADA')}
                aria-pressed={type === 'ENTRADA'}
                className="flex min-h-11 items-center justify-center gap-1.5 rounded-lg px-3 text-sm font-semibold transition"
                style={{
                  border: type === 'ENTRADA' ? '1px solid #059669' : '1px solid var(--border)',
                  background: type === 'ENTRADA' ? '#ecfdf5' : 'var(--surface-2)',
                  color: type === 'ENTRADA' ? '#047857' : 'var(--text-secondary)',
                }}
              >
                <ArrowDownLeft size={14} />
                Compra
              </button>

              <button
                type="button"
                onClick={() => setType('SALIDA')}
                aria-pressed={type === 'SALIDA'}
                className="flex min-h-11 items-center justify-center gap-1.5 rounded-lg px-3 text-sm font-semibold transition"
                style={{
                  border: type === 'SALIDA' ? '1px solid #2563eb' : '1px solid var(--border)',
                  background: type === 'SALIDA' ? '#eff6ff' : 'var(--surface-2)',
                  color: type === 'SALIDA' ? '#1d4ed8' : 'var(--text-secondary)',
                }}
              >
                <ArrowUpRight size={14} />
                Venta
              </button>

              <button
                type="button"
                onClick={() => setType('AJUSTE')}
                aria-pressed={type === 'AJUSTE'}
                className="flex min-h-11 items-center justify-center gap-1.5 rounded-lg px-3 text-sm font-semibold transition"
                style={{
                  border: type === 'AJUSTE' ? '1px solid #d97706' : '1px solid var(--border)',
                  background: type === 'AJUSTE' ? '#fffbeb' : 'var(--surface-2)',
                  color: type === 'AJUSTE' ? '#b45309' : 'var(--text-secondary)',
                }}
              >
                <RotateCcw size={14} />
                Ajuste Manual
              </button>

              <button
                type="button"
                onClick={() => setType('MERMA')}
                aria-pressed={type === 'MERMA'}
                className="flex min-h-11 items-center justify-center gap-1.5 rounded-lg px-3 text-sm font-semibold transition"
                style={{
                  border: type === 'MERMA' ? '1px solid #dc2626' : '1px solid var(--border)',
                  background: type === 'MERMA' ? '#fef2f2' : 'var(--surface-2)',
                  color: type === 'MERMA' ? '#b91c1c' : 'var(--text-secondary)',
                }}
              >
                <AlertOctagon size={14} />
                Merma / Baja
              </button>
            </div>
          </div>

          {/* Quantity */}
          <div>
            <label
              htmlFor={quantityId}
              style={{
                display: 'block',
                fontSize: 11,
                fontWeight: 600,
                color: 'var(--text-secondary)',
                marginBottom: 6,
                textTransform: 'uppercase',
                letterSpacing: '0.05em',
              }}
            >
              Cantidad de Unidades
            </label>
            <NumberField
              id={quantityId}
              value={quantityInput}
              onValueChange={setQuantityInput}
              className="w-full rounded-lg px-3 py-2 text-base font-bold transition"
              style={{
                border: '1px solid var(--border)',
                background: 'var(--surface-2)',
                color: 'var(--text-primary)',
                outline: 'none',
              }}
            />
          </div>

          {/* Reason */}
          <div>
            <label
              style={{
                display: 'block',
                fontSize: 11,
                fontWeight: 600,
                color: 'var(--text-secondary)',
                marginBottom: 6,
                textTransform: 'uppercase',
                letterSpacing: '0.05em',
              }}
            >
              Motivo / Observación
            </label>
            <input
              type="text"
              value={reason}
              onChange={e => setReason(e.target.value)}
              placeholder="Ej: Lote recibido proveedor, Venta mostrador #402..."
              className="w-full text-xs font-medium px-3 py-2 rounded-lg transition"
              style={{
                border: '1px solid var(--border)',
                background: 'var(--surface-2)',
                color: 'var(--text-primary)',
                outline: 'none',
              }}
            />
          </div>

          <div
            className="flex items-center justify-end gap-3 pt-3"
            style={{ borderTop: '1px solid var(--border)' }}
          >
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-semibold rounded-lg transition"
              style={{
                background: 'var(--surface-2)',
                border: '1px solid var(--border)',
                color: 'var(--text-secondary)',
              }}
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving || !currentProduct}
              className="min-h-11 rounded-lg px-4 text-sm font-bold text-white transition disabled:opacity-60"
              style={{ background: 'var(--accent)' }}
            >
              {saving ? 'Guardando…' : 'Confirmar Movimiento'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
