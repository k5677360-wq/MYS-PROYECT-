import React, { useState, useEffect, useLayoutEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import JsBarcode from 'jsbarcode';
import QRCode from 'qrcode';
import { 
  Printer, 
  X, 
  Barcode as BarcodeIcon, 
  QrCode, 
  Check, 
  Copy, 
  Layers, 
  CheckSquare, 
  Square, 
  Plus, 
  Minus,
  Trash2,
  Sparkles,
  Search
} from 'lucide-react';
import { Product } from '../types';
import { NumberField, readWholeNumber } from './NumberField';

interface BarcodeGeneratorModalProps {
  isOpen: boolean;
  onClose: () => void;
  products: Product[];
  initialSelectedProduct?: Product | null;
}

interface SelectedPrintItem {
  product: Product;
  copies: number;
}

export const BarcodeGeneratorModal: React.FC<BarcodeGeneratorModalProps> = ({
  isOpen,
  onClose,
  products,
  initialSelectedProduct,
}) => {
  // Mode: 'multi' (select multiple different products) or 'single' (one product with many copies)
  const [printMode, setPrintMode] = useState<'multi' | 'single'>('multi');
  const [codeType, setCodeType] = useState<'qr' | 'barcode'>('qr');
  
  // Multi-selection list: map of productId -> copies
  const [selectedItems, setSelectedItems] = useState<{ [productId: string]: number }>({});
  const [searchFilter, setSearchFilter] = useState('');

  // Single mode state
  const [singleProductId, setSingleProductId] = useState<string>('');
  const [copiesInput, setCopiesInput] = useState('12');
  const singleCopies = readWholeNumber(copiesInput, 1, 100);

  // Layout & printing preferences
  const [columns, setColumns] = useState<number>(3);
  const [showPrice, setShowPrice] = useState<boolean>(true);
  const [showName, setShowName] = useState<boolean>(true);
  const [showLogoHeader, setShowLogoHeader] = useState<boolean>(true);

  // Generated QR codes map: code -> dataURL
  const [qrCodeUrls, setQrCodeUrls] = useState<{ [code: string]: string }>({});
  const selectionInitialized = useRef(false);

  // Initialize selection
  useEffect(() => {
    if (!isOpen) { selectionInitialized.current = false; return; }
    if (selectionInitialized.current || !products.length) return;
    selectionInitialized.current = true;
    if (initialSelectedProduct) {
      setSingleProductId(initialSelectedProduct.id);
      setSelectedItems({ [initialSelectedProduct.id]: 2 });
    } else if (products.length > 0) {
      setSingleProductId(products[0].id);
      // Pre-select first 3 products with default 1 copy each for multi-print convenience
      const initialMap: { [id: string]: number } = {};
      products.slice(0, 3).forEach(p => {
        initialMap[p.id] = 2;
      });
      setSelectedItems(initialMap);
    }
  }, [initialSelectedProduct, products, isOpen]);

  // Generate QR data URLs whenever products or codeType changes
  useEffect(() => {
    if (codeType === 'qr' && isOpen) {
      let cancelled = false;
      const generateAllQrs = async () => {
        const urlMap: { [code: string]: string } = {};
        for (const p of products) {
          try {
            const url = await QRCode.toDataURL(p.code, {
              width: 140,
              margin: 1,
              color: {
                dark: '#0f172a',
                light: '#ffffff'
              }
            });
            urlMap[p.code] = url;
          } catch (err) {
            console.error('QR generation error for', p.code, err);
          }
        }
        if (!cancelled) setQrCodeUrls(urlMap);
      };
      generateAllQrs();
      return () => { cancelled = true; };
    }
  }, [codeType, products, isOpen]);

  // Render Barcodes via JsBarcode when in barcode mode
  useLayoutEffect(() => {
    if (codeType === 'barcode' && isOpen) {
        const svgElements = document.querySelectorAll<SVGSVGElement>('.printable-barcode-svg');
        svgElements.forEach(el => {
          const code = el.getAttribute('data-code');
          if (code) {
            try {
              JsBarcode(el, code, {
                format: 'CODE128',
                lineColor: '#0f172a',
                width: 1.5,
                height: 38,
                displayValue: true,
                fontSize: 10,
                font: 'monospace',
                margin: 2,
              });
            } catch (e) {
              console.warn(e);
            }
          }
        });
    }
  }, [codeType, selectedItems, singleProductId, singleCopies, printMode, isOpen, columns, products]);

  // Compute final list of items to print
  const itemsToPrint: { product: Product; copyIndex: number }[] = [];

  if (printMode === 'multi') {
    Object.entries(selectedItems).forEach(([prodId, count]) => {
      const prod = products.find(p => p.id === prodId);
      if (prod && count > 0) {
        for (let i = 0; i < count; i++) {
          itemsToPrint.push({ product: prod, copyIndex: i });
        }
      }
    });
  } else {
    const prod = products.find(p => p.id === singleProductId) || products[0];
    if (prod && singleCopies !== null) {
      for (let i = 0; i < singleCopies; i++) {
        itemsToPrint.push({ product: prod, copyIndex: i });
      }
    }
  }

  // Toggle selection for a product
  const toggleSelectProduct = (productId: string) => {
    setSelectedItems(prev => {
      const copy = { ...prev };
      if (copy[productId]) {
        delete copy[productId];
      } else {
        copy[productId] = 1;
      }
      return copy;
    });
  };

  const updateItemCopies = (productId: string, delta: number) => {
    setSelectedItems(prev => {
      const current = prev[productId] || 0;
      const next = Math.max(1, current + delta);
      return { ...prev, [productId]: next };
    });
  };

  const handleSelectAll = () => {
    const allMap: { [id: string]: number } = {};
    products.forEach(p => {
      allMap[p.id] = 1;
    });
    setSelectedItems(allMap);
  };

  const handleClearSelection = () => {
    setSelectedItems({});
  };

  const handlePrint = () => {
    window.print();
  };

  if (!isOpen) return null;

  const filteredCatalog = products.filter(p => 
    p.name.toLowerCase().includes(searchFilter.toLowerCase()) ||
    p.code.toLowerCase().includes(searchFilter.toLowerCase()) ||
    p.category.toLowerCase().includes(searchFilter.toLowerCase())
  );

  return (
    <>
    <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-3 sm:p-5 overflow-y-auto">
      <div className="flex max-h-[94dvh] w-full max-w-5xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl no-print">
        {/* Header (Negro, Rojo y Plata) */}
        <div className="flex shrink-0 items-center justify-between gap-2 border-b border-slate-800 bg-slate-950 px-3 py-3 text-white sm:px-6 sm:py-4">
          <div className="flex items-center gap-3">
            <div className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-red-600 text-sm font-black text-white shadow-md shadow-red-900/50">
              MYS
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="font-black text-base text-white tracking-tight">
                  Centro de Impresión de Códigos QR & Barras
                </h2>
                <span className="hidden rounded border border-slate-700 bg-slate-800 px-2 py-0.5 text-[10px] font-bold text-slate-300 sm:inline">
                  {codeType === 'qr' ? 'Código QR 2D' : 'Código de Barras 1D'}
                </span>
              </div>
              <p className="hidden text-xs font-medium text-slate-400 sm:block">
                Selecciona diferentes artículos o un solo lote para imprimir en hojas adhesivas A4
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            aria-label="Cerrar impresión"
            className="grid size-9 shrink-0 place-items-center rounded-lg text-slate-400 transition hover:bg-slate-800 hover:text-white"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Top Controls Bar: QR vs Barcode & Single vs Multi */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-100 px-3 py-2 text-xs sm:gap-3 sm:px-6">
          {/* Format Toggle: QR vs Barcode */}
          <div className="flex max-w-full flex-wrap items-center gap-1.5 rounded-xl border border-slate-300 bg-white p-1 shadow-xs">
            <span className="hidden px-2 font-bold text-slate-600 md:inline">Tipo de Etiqueta:</span>
            <button
              onClick={() => setCodeType('qr')}
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg font-bold transition ${
                codeType === 'qr'
                  ? 'bg-red-600 text-white shadow-sm'
                  : 'text-slate-700 hover:bg-slate-100'
              }`}
            >
              <QrCode className="w-3.5 h-3.5" />
              Código QR (Recomendado)
            </button>
            <button
              onClick={() => setCodeType('barcode')}
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg font-bold transition ${
                codeType === 'barcode'
                  ? 'bg-red-600 text-white shadow-sm'
                  : 'text-slate-700 hover:bg-slate-100'
              }`}
            >
              <BarcodeIcon className="w-3.5 h-3.5" />
              Código de Barras 128
            </button>
          </div>

          {/* Mode Toggle: Multi-product selection vs Single product */}
          <div className="flex max-w-full flex-wrap items-center gap-1.5 rounded-xl border border-slate-300 bg-white p-1 shadow-xs">
            <span className="hidden px-2 font-bold text-slate-600 md:inline">Modo de Selección:</span>
            <button
              onClick={() => setPrintMode('multi')}
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg font-bold transition ${
                printMode === 'multi'
                  ? 'bg-slate-900 text-white shadow-sm'
                  : 'text-slate-700 hover:bg-slate-100'
              }`}
            >
              <CheckSquare className="w-3.5 h-3.5 text-red-400" />
              Diferentes Productos a la vez
            </button>
            <button
              onClick={() => setPrintMode('single')}
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-lg font-bold transition ${
                printMode === 'single'
                  ? 'bg-slate-900 text-white shadow-sm'
                  : 'text-slate-700 hover:bg-slate-100'
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              Un solo producto (Lote)
            </button>
          </div>
        </div>

        {/* Content Body: Left Column Selection & Right Column Live Sheet Preview */}
        <div className="grid min-h-0 flex-1 grid-cols-1 gap-4 overflow-y-auto p-3 sm:gap-6 sm:p-6 lg:grid-cols-12">
          {/* Left Selection Column (5 cols on lg) */}
          <div className="lg:col-span-5 space-y-4 lg:border-r lg:border-slate-200 lg:pr-5 flex flex-col justify-between">
            {printMode === 'multi' ? (
              <div className="space-y-3 flex-1 flex flex-col">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-900 uppercase tracking-wider">
                    Selecciona los artículos a imprimir
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={handleSelectAll}
                      className="text-[11px] font-bold text-red-600 hover:text-red-700 underline"
                    >
                      Todos
                    </button>
                    <span className="text-slate-300">|</span>
                    <button
                      onClick={handleClearSelection}
                      className="text-[11px] font-bold text-slate-500 hover:text-slate-800"
                    >
                      Limpiar
                    </button>
                  </div>
                </div>

                {/* Filter input */}
                <div className="relative">
                  <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
                  <input
                    type="text"
                    placeholder="Filtrar por tablet, trípode, reloj..."
                    value={searchFilter}
                    onChange={e => setSearchFilter(e.target.value)}
                    className="w-full pl-8 pr-3 py-1.5 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-red-500 font-medium"
                  />
                </div>

                {/* Products list with checkboxes and counters */}
                <div className="border border-slate-200 rounded-xl divide-y divide-slate-100 overflow-y-auto max-h-[290px] bg-slate-50/50">
                  {filteredCatalog.map(product => {
                    const isSelected = !!selectedItems[product.id];
                    const count = selectedItems[product.id] || 0;

                    return (
                      <div
                        key={product.id}
                        className={`p-2.5 flex items-center justify-between gap-2 transition ${
                          isSelected ? 'bg-red-50/60' : 'hover:bg-white'
                        }`}
                      >
                        <div
                          onClick={() => toggleSelectProduct(product.id)}
                          className="flex items-center gap-2 flex-1 cursor-pointer min-w-0"
                        >
                          <div className={`p-1 rounded text-white ${isSelected ? 'bg-red-600' : 'bg-slate-300'}`}>
                            {isSelected ? <Check className="w-3 h-3 stroke-[3]" /> : <div className="w-3 h-3" />}
                          </div>
                          <div className="min-w-0">
                            <p className="text-xs font-bold text-slate-900 truncate">{product.name}</p>
                            <p className="text-[10px] text-slate-500 font-mono">
                              SKU: {product.code} • S/ {product.sellingPrice.toFixed(2)}
                            </p>
                          </div>
                        </div>

                        {isSelected && (
                          <div className="flex items-center gap-1 shrink-0 bg-white border border-slate-200 rounded-lg p-0.5 shadow-2xs">
                            <button
                              onClick={() => updateItemCopies(product.id, -1)}
                              className="p-1 text-slate-600 hover:text-red-600 rounded"
                              title="Restar etiqueta"
                            >
                              <Minus className="w-3 h-3" />
                            </button>
                            <span className="text-xs font-bold w-5 text-center text-slate-900">
                              {count}
                            </span>
                            <button
                              onClick={() => updateItemCopies(product.id, 1)}
                              className="p-1 text-slate-600 hover:text-emerald-600 rounded"
                              title="Sumar etiqueta"
                            >
                              <Plus className="w-3 h-3" />
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : (
              /* Single Product Selection Mode */
              <div className="space-y-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Seleccionar Producto para Lote
                  </label>
                  <select
                    value={singleProductId}
                    onChange={e => setSingleProductId(e.target.value)}
                    className="w-full text-xs font-bold px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-red-500 cursor-pointer"
                  >
                    {products.map(p => (
                      <option key={p.id} value={p.id}>
                        {p.name} - S/ {p.sellingPrice.toFixed(2)} ({p.code})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">
                    Cantidad de Copias a Imprimir
                  </label>
                  <div className="grid grid-cols-4 gap-1.5">
                    {[4, 8, 12, 24].map(qty => (
                      <button
                        key={qty}
                        type="button"
                      onClick={() => setCopiesInput(String(qty))}
                        className={`py-1.5 text-xs font-bold rounded-lg border transition ${
                          singleCopies === qty
                            ? 'bg-red-600 text-white border-red-600 shadow-sm'
                            : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                        }`}
                      >
                        {qty} copias
                      </button>
                    ))}
                  </div>
                  <NumberField
                    aria-label="Cantidad de etiquetas"
                    value={copiesInput}
                    onValueChange={setCopiesInput}
                    className="mt-2 min-h-10 w-full rounded-lg border border-slate-200 bg-slate-50 px-3 text-center text-base font-bold"
                    placeholder="Cantidad personalizada"
                  />
                  {copiesInput.trim() && singleCopies === null && <p className="mt-1 text-xs text-red-700">Ingresa entre 1 y 100 etiquetas.</p>}
                </div>
              </div>
            )}

            {/* Print Options & Columns */}
            <div className="space-y-2 pt-3 border-t border-slate-200 text-xs">
              <span className="font-bold text-slate-900 block">Formato de la Hoja de Impresión</span>
              
              <div className="grid grid-cols-2 gap-2">
                <label className="flex items-center gap-2 text-slate-700 cursor-pointer font-medium">
                  <input
                    type="checkbox"
                    checked={showLogoHeader}
                    onChange={e => setShowLogoHeader(e.target.checked)}
                    className="rounded text-red-600 focus:ring-red-500"
                  />
                  <span>Encabezado MYS</span>
                </label>

                <label className="flex items-center gap-2 text-slate-700 cursor-pointer font-medium">
                  <input
                    type="checkbox"
                    checked={showPrice}
                    onChange={e => setShowPrice(e.target.checked)}
                    className="rounded text-red-600 focus:ring-red-500"
                  />
                  <span>Mostrar Precio (S/)</span>
                </label>
              </div>

              <div className="pt-1 flex items-center justify-between">
                <span className="text-[11px] text-slate-600 font-semibold">Columnas por hoja:</span>
                <div className="flex gap-1.5">
                  {[2, 3, 4].map(c => (
                    <button
                      key={c}
                      type="button"
                      onClick={() => setColumns(c)}
                      className={`px-3 py-1 text-xs font-bold rounded-lg border ${
                        columns === c
                          ? 'bg-slate-900 text-white border-slate-900'
                          : 'bg-white text-slate-600 border-slate-200'
                      }`}
                    >
                      {c} Cols
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Print Call to Action */}
            <div className="pt-2">
              <button
                onClick={handlePrint}
                disabled={itemsToPrint.length === 0 || (codeType === 'qr' && itemsToPrint.some(item => !qrCodeUrls[item.product.code]))}
                className="w-full inline-flex items-center justify-center gap-2 py-3 px-4 bg-red-600 hover:bg-red-700 active:scale-95 disabled:opacity-40 text-white font-black text-sm rounded-xl shadow-lg shadow-red-900/30 transition"
              >
                <Printer className="w-4 h-4" />
                Imprimir Hoja con {itemsToPrint.length} Etiquetas
              </button>
              <p className="text-[11px] text-slate-500 text-center mt-1.5 font-medium">
                Listo para papel autoadhesivo A4 (100% de escala)
              </p>
            </div>
          </div>

          {/* Right Preview Column (7 cols on lg) */}
          <div className="lg:col-span-7 flex flex-col space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-bold text-slate-900 uppercase tracking-wider">
                Vista Previa de la Hoja ({itemsToPrint.length} etiquetas generadas)
              </span>
              <span className="text-xs text-slate-500 font-mono">
                {codeType === 'qr' ? 'Formato QR 2D' : 'Formato CODE128'}
              </span>
            </div>

            <div className="flex-1 bg-slate-100 p-4 rounded-xl border border-slate-300 overflow-y-auto max-h-[490px]">
              {itemsToPrint.length === 0 ? (
                <div className="p-12 text-center text-slate-400">
                  <QrCode className="w-12 h-12 mx-auto text-slate-300 mb-2" />
                  <p className="text-sm font-bold text-slate-700">No hay etiquetas seleccionadas</p>
                  <p className="text-xs text-slate-400">Marca los productos en el panel izquierdo para generar su código.</p>
                </div>
              ) : (
                <div
                  className="grid gap-3 bg-white p-4 rounded-lg shadow-sm border border-slate-300"
                  style={{ gridTemplateColumns: `repeat(${columns}, minmax(0, 1fr))` }}
                >
                  {itemsToPrint.map((item, idx) => (
                    <div
                      key={idx}
                      className="border border-dashed border-slate-300 rounded-lg p-2.5 flex flex-col items-center justify-center text-center bg-white shadow-2xs relative"
                    >
                      {/* Brand Header */}
                      {showLogoHeader && (
                        <div className="flex items-center gap-1 mb-1">
                          <span className="text-[9px] font-black tracking-widest text-red-600 uppercase">
                            MYS
                          </span>
                          <span className="w-1 h-1 rounded-full bg-slate-400" />
                          <span className="text-[8px] font-bold text-slate-400 uppercase">
                            ORIGINAL
                          </span>
                        </div>
                      )}

                      {/* Product Name */}
                      {showName && (
                        <p className="text-[10px] font-extrabold text-slate-900 leading-snug line-clamp-2 w-full mb-1">
                          {item.product.name}
                        </p>
                      )}

                      {/* QR Code or Barcode */}
                      {codeType === 'qr' ? (
                        <div className="p-1 bg-white rounded border border-slate-200 my-0.5">
                          {qrCodeUrls[item.product.code] ? (
                            <img
                              src={qrCodeUrls[item.product.code]}
                              alt="QR"
                              className="w-20 h-20 object-contain mx-auto"
                            />
                          ) : (
                            <div className="w-20 h-20 bg-slate-100 animate-pulse rounded flex items-center justify-center text-[9px] text-slate-400">
                              Generando...
                            </div>
                          )}
                          <p className="text-[9px] font-mono font-bold text-slate-700 mt-0.5">
                            {item.product.code}
                          </p>
                        </div>
                      ) : (
                        <div className="w-full flex flex-col items-center my-0.5">
                          <svg
                            className="printable-barcode-svg max-w-full"
                            data-code={item.product.code}
                          />
                        </div>
                      )}

                      {/* Price in Soles */}
                      {showPrice && (
                        <p className="text-[12px] font-black text-slate-900 mt-1">
                          S/ {item.product.sellingPrice.toFixed(2)}
                        </p>
                      )}

                      {/* Tag pill */}
                      {item.product.tags && item.product.tags.length > 0 && (
                        <span className="mt-1 text-[8px] font-black uppercase tracking-wider bg-slate-100 text-slate-700 px-1.5 py-0.5 rounded">
                          {item.product.tags[0]}
                        </span>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>

    {createPortal(
      <div id="printable-labels-area" className="hidden">
        <div
          style={{
            display: 'grid',
            gridTemplateColumns: `repeat(${columns}, 1fr)`,
            gap: '8px',
            padding: '12px',
          }}
        >
          {itemsToPrint.map((item, idx) => (
            <div
              key={idx}
              style={{
                border: '1px solid #cbd5e1',
                borderRadius: '6px',
                padding: '8px',
                textAlign: 'center',
                pageBreakInside: 'avoid',
                background: '#ffffff'
              }}
            >
              {showLogoHeader && (
                <div style={{ fontSize: '9px', fontWeight: '900', letterSpacing: '1px', color: '#dc2626', marginBottom: '2px' }}>
                  MYS • ORIGINAL
                </div>
              )}
              {showName && (
                <div style={{ fontSize: '10px', fontWeight: 'bold', color: '#0f172a', marginBottom: '4px', lineHeight: '1.2' }}>
                  {item.product.name}
                </div>
              )}
              {codeType === 'qr' ? (
                <div style={{ textAlign: 'center' }}>
                  {qrCodeUrls[item.product.code] && (
                    <img
                      src={qrCodeUrls[item.product.code]}
                      alt="QR"
                      style={{ width: '80px', height: '80px', margin: '0 auto', display: 'block' }}
                    />
                  )}
                  <div style={{ fontSize: '9px', fontFamily: 'monospace', fontWeight: 'bold', color: '#334155', marginTop: '2px' }}>
                    {item.product.code}
                  </div>
                </div>
              ) : (
                <svg
                  className="printable-barcode-svg"
                  data-code={item.product.code}
                  style={{ margin: '0 auto', maxWidth: '100%', display: 'block' }}
                />
              )}
              {showPrice && (
                <div style={{ fontSize: '12px', fontWeight: '900', color: '#0f172a', marginTop: '4px' }}>
                  S/ {item.product.sellingPrice.toFixed(2)}
                </div>
              )}
            </div>
          ))}
        </div>
      </div>,
      document.body,
    )}
    </>
  );
};
