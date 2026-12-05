import React, { useEffect, useRef, useState } from 'react';
import { Html5Qrcode } from 'html5-qrcode';
import { 
  X, 
  Camera, 
  RefreshCw, 
  Volume2, 
  VolumeX, 
  Plus, 
  Minus, 
  CheckCircle2, 
  AlertCircle,
  PackagePlus
} from 'lucide-react';
import { Product } from '../types';
import { NumberField, readWholeNumber } from './NumberField';

interface BarcodeScannerModalProps {
  isOpen: boolean;
  onClose: () => void;
  products: Product[];
  isAdmin?: boolean;
  onRecordStockMovement: (productId: string, type: 'ENTRADA' | 'SALIDA' | 'AJUSTE', quantity: number, reason: string) => void | Promise<void>;
  onRegisterNewWithCode: (code: string) => void;
}

export const BarcodeScannerModal: React.FC<BarcodeScannerModalProps> = ({
  isOpen,
  onClose,
  products,
  isAdmin = false,
  onRecordStockMovement,
  onRegisterNewWithCode,
}) => {
  const [scannerActive, setScannerActive] = useState(false);
  const [scannedCode, setScannedCode] = useState<string | null>(null);
  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment');
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [feedbackMessage, setFeedbackMessage] = useState<string | null>(null);
  const [quantityInput, setQuantityInput] = useState('1');
  const [working, setWorking] = useState(false);
  const quantity = readWholeNumber(quantityInput, 1, 100_000);
  const matchedProduct = products.find(product => product.code.toLowerCase() === scannedCode?.toLowerCase());
  const saleTotal = matchedProduct && quantity !== null
    ? matchedProduct.sellingPrice * quantity
    : null;
  const formatSoles = (amount: number) => `S/ ${amount.toFixed(2)}`;

  const html5QrCodeRef = useRef<Html5Qrcode | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const operations = useRef(Promise.resolve());
  const detection = useRef<(code: string) => void>(() => {});
  const lastCode = useRef('');
  const activeSession = useRef(false);

  const playBeep = () => {
    if (!soundEnabled) return;
    try {
      if (!audioContextRef.current) {
        audioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)();
      }
      const ctx = audioContextRef.current;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(850, ctx.currentTime);
      gain.gain.setValueAtTime(0.18, ctx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.01, ctx.currentTime + 0.12);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start();
      osc.stop(ctx.currentTime + 0.12);

      if ('vibrate' in navigator) {
        navigator.vibrate(80);
      }
    } catch (e) {
      console.warn('Audio feedback error', e);
    }
  };

  useEffect(() => {
    if (!isOpen) {
      lastCode.current = '';
      setScannedCode(null);
      setFeedbackMessage(null);
      return;
    }
    const elementId = 'interactive-barcode-reader';
    let closed = false;
    activeSession.current = true;
    operations.current = operations.current.then(async () => {
      if (closed) return;
      setScannerActive(false);
      try {
        const scanner = new Html5Qrcode(elementId);
        html5QrCodeRef.current = scanner;
        await scanner.start(
          { facingMode },
          { fps: 10 },
          (code) => { if (!closed) detection.current(code); },
          () => {}
        );
        if (!closed) { setScannerActive(true); setFeedbackMessage(null); }
      } catch {
        if (!closed) setFeedbackMessage('No se pudo abrir la cámara. Revisa los permisos o elige una imagen del código.');
      }
    });
    return () => {
      closed = true;
      activeSession.current = false;
      operations.current = operations.current.then(async () => {
        const scanner = html5QrCodeRef.current;
        if (scanner?.isScanning) await scanner.stop().catch(() => {});
        html5QrCodeRef.current = null;
      });
    };
  }, [isOpen, facingMode]);

  detection.current = (code: string) => {
    const cleanCode = code.trim();
    if (!cleanCode || cleanCode === lastCode.current) return;
    lastCode.current = cleanCode;
    playBeep();
    setScannedCode(cleanCode);
    setFeedbackMessage(null);
    setQuantityInput('1');
  };

  const scanImage = (file: File) => {
    operations.current = operations.current.then(async () => {
      if (!activeSession.current) return;
      try {
        const scanner = html5QrCodeRef.current ?? new Html5Qrcode('interactive-barcode-reader');
        if (scanner.isScanning) await scanner.stop();
        setScannerActive(false);
        const code = await scanner.scanFile(file, false);
        if (activeSession.current) detection.current(code);
      } catch {
        if (activeSession.current) setFeedbackMessage('No se encontró un código legible en la imagen. Intenta con otra.');
      }
    });
  };

  const handleAction = async (type: 'ENTRADA' | 'SALIDA') => {
    if (!matchedProduct || working) return;
    if (type === 'ENTRADA' && !isAdmin) {
      setFeedbackMessage('Solo un administrador puede registrar compras.');
      return;
    }
    if (quantity === null) {
      setFeedbackMessage('Ingresa una cantidad entera entre 1 y 100 000.');
      return;
    }
    const qty = quantity;
    setWorking(true);
    try {
      await onRecordStockMovement(
        matchedProduct.id,
        type,
        qty,
        type === 'ENTRADA' ? 'Compra por escaneo' : 'Venta por escaneo'
      );
      setFeedbackMessage(type === 'ENTRADA'
        ? `✓ Compra registrada: ${qty} ${matchedProduct.unit} de "${matchedProduct.name}"`
        : `✓ Venta registrada: ${qty} ${matchedProduct.unit} de "${matchedProduct.name}" · Total ${formatSoles(matchedProduct.sellingPrice * qty)}`);
    } catch (cause) {
      setFeedbackMessage(cause instanceof Error ? cause.message : 'No se pudo registrar el movimiento.');
    } finally {
      setWorking(false);
    }
  };

  const handleClose = () => {
    onClose();
  };

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-2 sm:p-4"
      style={{ background: 'rgba(0,0,0,0.6)', backdropFilter: 'blur(3px)' }}
    >
      <div
        className="flex max-h-[92dvh] w-full flex-col overflow-hidden rounded-2xl shadow-xl"
        style={{
          maxWidth: 480,
          background: 'var(--surface)',
          border: '1px solid var(--border)',
        }}
      >
        {/* Header */}
        <div
          className="flex items-center justify-between px-5 py-3.5"
          style={{ background: 'var(--sidebar-bg)', color: '#fff' }}
        >
          <div className="flex items-center gap-2.5">
            <div
              className="w-8 h-8 rounded-lg flex items-center justify-center"
              style={{ background: 'var(--accent)', color: '#fff' }}
            >
              <Camera size={16} />
            </div>
            <div>
              <h2 style={{ fontSize: 14, fontWeight: 700, color: '#fff' }}>Escáner de Códigos</h2>
              <p style={{ fontSize: 10, color: 'rgba(255,255,255,0.7)' }}>{scannerActive ? 'Cámara activa' : 'QR y códigos de barras'}</p>
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              onClick={() => setFacingMode(prev => prev === 'environment' ? 'user' : 'environment')}
              className="p-1.5 rounded-lg text-slate-300 hover:text-white transition"
              title="Cambiar cámara"
            >
              <RefreshCw size={15} />
            </button>
            <button
              onClick={() => setSoundEnabled(prev => !prev)}
              className="p-1.5 rounded-lg text-slate-300 hover:text-white transition"
              title="Activar/Desactivar sonido"
            >
              {soundEnabled ? <Volume2 size={15} /> : <VolumeX size={15} />}
            </button>
            <button
              onClick={handleClose}
              className="p-1.5 rounded-lg text-slate-300 hover:text-white transition"
            >
              <X size={16} />
            </button>
          </div>
        </div>

        {/* Video Area */}
        <div className="relative flex h-[min(14rem,34dvh)] shrink-0 items-center justify-center overflow-hidden bg-black sm:h-64">
          <div id="interactive-barcode-reader" className="w-full h-full object-cover" />

          {/* Scanner Box Target */}
          <div className="absolute inset-0 pointer-events-none flex items-center justify-center">
            <div
              className="w-48 h-48 border-2 border-red-500 rounded-xl relative shadow-lg"
              style={{ borderColor: 'var(--accent)' }}
            >
              <div
                className="absolute top-0 left-0 right-0 h-0.5"
                style={{ background: 'var(--accent)', boxShadow: '0 0 8px rgba(192,57,43,0.8)' }}
              />
            </div>
          </div>

          <div
            className="absolute bottom-2 px-3 py-0.5 rounded-full text-[10px] text-white font-medium"
            style={{ background: 'rgba(0,0,0,0.6)' }}
          >
            Apunta la cámara al código de barras o QR
          </div>
        </div>

        {/* Results & Quick Actions */}
        <div className="p-4 space-y-3 flex-1 overflow-y-auto">
          <label className="block text-xs font-semibold">
            Leer código desde una imagen
            <input type="file" accept="image/*" className="mt-1 block w-full text-xs" onChange={event => {
              const file = event.currentTarget.files?.[0];
              if (file) scanImage(file);
              event.currentTarget.value = '';
            }} />
          </label>
          {feedbackMessage && (
            <div
              className="p-2.5 rounded-lg text-xs flex items-center gap-2"
              style={{
                background: matchedProduct ? '#ecfdf5' : '#fffbeb',
                border: `1px solid ${matchedProduct ? '#a7f3d0' : '#fde68a'}`,
                color: matchedProduct ? '#047857' : '#b45309',
              }}
            >
              {matchedProduct ? (
                <CheckCircle2 size={15} className="shrink-0" />
              ) : (
                <AlertCircle size={15} className="shrink-0" />
              )}
              <span className="font-semibold truncate">{feedbackMessage}</span>
            </div>
          )}

          {scannedCode && matchedProduct ? (
            <div
              className="rounded-xl p-3.5 space-y-3"
              style={{ background: 'var(--surface-2)', border: '1px solid var(--border)' }}
            >
              <div className="flex items-start justify-between">
                <div>
                  <h3 style={{ fontSize: 13, fontWeight: 700, color: 'var(--text-primary)' }}>
                    {matchedProduct.name}
                  </h3>
                  <p style={{ fontSize: 11, fontFamily: 'monospace', color: 'var(--text-muted)', marginTop: 2 }}>
                    {matchedProduct.code}
                  </p>
                  {matchedProduct.tags && matchedProduct.tags.length > 0 && (
                    <div className="flex flex-wrap gap-1 mt-1.5">
                      {matchedProduct.tags.map(t => (
                        <span
                          key={t}
                          className="text-[9px] font-semibold px-1.5 py-0.5 rounded"
                          style={{ background: 'var(--surface)', color: 'var(--text-secondary)', border: '1px solid var(--border)' }}
                        >
                          {t}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
                <div className="text-right">
                  <span style={{ fontSize: 10, textTransform: 'uppercase', fontWeight: 600, color: 'var(--text-muted)' }}>
                    Precio por unidad
                  </span>
                  <div style={{ fontSize: 14, fontWeight: 800, color: '#16a34a' }}>
                    {formatSoles(matchedProduct.sellingPrice)}
                  </div>
                </div>
              </div>

              {/* Stock display */}
              <div
                className="flex items-center justify-between p-2.5 rounded-lg"
                style={{ background: 'var(--surface)', border: '1px solid var(--border)' }}
              >
                <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-secondary)' }}>
                  Stock Actual en Almacén:
                </span>
                <span style={{ fontSize: 14, fontWeight: 800, color: 'var(--text-primary)' }}>
                  {matchedProduct.stock} {matchedProduct.unit}
                </span>
              </div>

              {/* Controls */}
              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-secondary)' }}>
                    Cantidad:
                  </span>
                  <NumberField
                    aria-label="Cantidad"
                    value={quantityInput}
                    onValueChange={setQuantityInput}
                    className="min-h-10 w-20 rounded-lg px-2 py-1 text-center text-base font-bold"
                    style={{
                      border: '1px solid var(--border)',
                      background: 'var(--surface)',
                      color: 'var(--text-primary)',
                      outline: 'none',
                    }}
                  />
                </div>

                {quantityInput.trim() && quantity === null && (
                  <p className="text-xs text-red-700">Ingresa una cantidad entera entre 1 y 100 000.</p>
                )}
                {saleTotal !== null && (
                  <div
                    className="flex items-center justify-between gap-3 rounded-lg px-3 py-2.5"
                    style={{ background: '#ecfdf5', border: '1px solid #a7f3d0' }}
                    aria-live="polite"
                  >
                    <div>
                      <p style={{ fontSize: 11, fontWeight: 600, color: '#166534' }}>
                        Total de la venta · Cantidad: {quantity} {matchedProduct.unit}
                      </p>
                      <p style={{ fontSize: 10, color: '#15803d', marginTop: 2 }}>
                        {formatSoles(matchedProduct.sellingPrice)} × {quantity}
                      </p>
                    </div>
                    <strong style={{ fontSize: 20, color: '#166534', whiteSpace: 'nowrap' }}>
                      {formatSoles(saleTotal)}
                    </strong>
                  </div>
                )}
                <div className={`grid ${isAdmin ? 'grid-cols-2' : 'grid-cols-1'} gap-2`}>
                  {isAdmin && <button
                    onClick={() => handleAction('ENTRADA')}
                    disabled={working || quantity === null}
                    className="flex min-h-11 items-center justify-center gap-1.5 rounded-lg px-3 text-sm font-semibold text-white transition"
                    style={{ background: '#059669' }}
                  >
                    <Plus size={14} />
                    Compra
                  </button>}
                  <button
                    onClick={() => handleAction('SALIDA')}
                    disabled={working || quantity === null || quantity > matchedProduct.stock}
                    className="flex min-h-11 items-center justify-center gap-1.5 rounded-lg px-3 text-sm font-semibold text-white transition disabled:opacity-40"
                    style={{ background: 'var(--accent)' }}
                  >
                    <Minus size={14} />
                    {saleTotal === null ? 'Venta' : `Venta · ${formatSoles(saleTotal)}`}
                  </button>
                </div>
              </div>
            </div>
          ) : scannedCode && !matchedProduct ? (
            <div
              className="rounded-xl p-4 text-center space-y-3"
              style={{ background: 'var(--surface-2)', border: '1px solid var(--border)' }}
            >
              <p style={{ fontSize: 12, color: 'var(--text-secondary)' }}>
                El código <span style={{ fontFamily: 'monospace', fontWeight: 700, color: 'var(--text-primary)' }}>{scannedCode}</span> no está en el catálogo.
              </p>
              {isAdmin && <button
                onClick={() => {
                  handleClose();
                  onRegisterNewWithCode(scannedCode);
                }}
                className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2 text-white font-semibold text-xs rounded-lg transition"
                style={{ background: 'var(--accent)' }}
              >
                <PackagePlus size={15} />
                Registrar Como Nuevo Producto
              </button>}
            </div>
          ) : (
            <div style={{ padding: '16px', textAlign: 'center', color: 'var(--text-muted)', fontSize: 12 }}>
              Apunta al código para consultar o registrar movimientos...
            </div>
          )}
        </div>

        {/* Footer */}
        <div
          className="p-3 flex items-center justify-between"
          style={{ background: 'var(--surface-2)', borderTop: '1px solid var(--border)' }}
        >
          <button
            onClick={() => {
              lastCode.current = '';
              setScannedCode(null);
              setFeedbackMessage(null);
            }}
            className="text-xs font-semibold"
            style={{ color: 'var(--text-secondary)' }}
          >
            Limpiar lectura
          </button>
          <button
            onClick={handleClose}
            className="px-3.5 py-1.5 text-xs font-semibold rounded-lg transition"
            style={{
              background: 'var(--surface)',
              border: '1px solid var(--border)',
              color: 'var(--text-secondary)',
            }}
          >
            Cerrar Escáner
          </button>
        </div>
      </div>
    </div>
  );
};
