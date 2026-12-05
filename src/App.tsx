import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { TopNav } from './components/TopNav';
import { Sidebar } from './components/Sidebar';
import { Dashboard } from './components/Dashboard';
import { ProductList } from './components/ProductList';
import { KardexView } from './components/KardexView';
import { ProductModal } from './components/ProductModal';
import { BarcodeScannerModal } from './components/BarcodeScannerModal';
import { BarcodeGeneratorModal } from './components/BarcodeGeneratorModal';
import { StockMovementModal } from './components/StockMovementModal';
import { LoginModal } from './components/LoginModal';
import { ClientCatalogView } from './components/ClientCatalogView';
import { UsersView } from './components/UsersView';
import { BusinessView } from './components/BusinessView';
import { StorageService, DEFAULT_CATEGORIES, DEFAULT_TAGS, InventorySnapshot, MovementInput } from './services/storage';
import { AuthService } from './services/auth';
import { useSessionActivity } from './services/useSessionActivity';
import { ApiError } from './services/api';
import { Product, Movement, ActiveTab, UserSession, MovementType } from './types';
import { BusinessProfile, DEFAULT_BUSINESS } from './types/business';
import { CheckCircle2, AlertCircle, Info, LoaderCircle } from 'lucide-react';

interface Toast {
  id: string;
  type: 'success' | 'error' | 'info';
  message: string;
}

const emptyProducts: Product[] = [];
const emptyMovements: Movement[] = [];
const folderPicker = window as Window & { showDirectoryPicker?: (options: { mode: 'readwrite' }) => Promise<FileSystemDirectoryHandle> };
const pendingMovementKey = (account: string) => `mys-pending-movement:${account}`;

export function App() {
  const [currentUser, setCurrentUser] = useState<UserSession | null>(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [needsSetup, setNeedsSetup] = useState(false);
  const [authStatusError, setAuthStatusError] = useState('');
  const [sessionNotice, setSessionNotice] = useState('');
  const isPublicCatalogMode = /^\/catalogo\/?$/.test(window.location.pathname) ||
    window.location.hash.toLowerCase().includes('catalogo') || new URLSearchParams(window.location.search).has('catalogo');
  const [publicSnapshot, setPublicSnapshot] = useState<InventorySnapshot>();
  const [businessBrand, setBusinessBrand] = useState<BusinessProfile>(DEFAULT_BUSINESS);
  const [privateSnapshot, setPrivateSnapshot] = useState<InventorySnapshot & { account: string }>();
  const [publicCatalogError, setPublicCatalogError] = useState('');
  const [backingUp, setBackingUp] = useState(false);
  const [backupFolder, setBackupFolder] = useState<FileSystemDirectoryHandle>();
  const [activeTab, setActiveTab] = useState<ActiveTab>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [activeTagFilter, setActiveTagFilter] = useState<string | null>(null);
  const [globalSearch, setGlobalSearch] = useState('');
  const [isProductModalOpen, setIsProductModalOpen] = useState(false);
  const [productToEdit, setProductToEdit] = useState<Product | null>(null);
  const [scannedProductCode, setScannedProductCode] = useState('');
  const [isScannerOpen, setIsScannerOpen] = useState(false);
  const [isBarcodeModalOpen, setIsBarcodeModalOpen] = useState(false);
  const [barcodeSelectedProduct, setBarcodeSelectedProduct] = useState<Product | null>(null);
  const [isStockMovementModalOpen, setIsStockMovementModalOpen] = useState(false);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [pendingMovement, setPendingMovement] = useState<{ account: string; input: MovementInput }>();
  const [retryingMovement, setRetryingMovement] = useState(false);
  const submittingMovement = useRef(false);

  const account = currentUser ? `${currentUser.username}:${currentUser.role}` : '';
  const privateData = privateSnapshot?.account === account ? privateSnapshot : undefined;
  const products = privateData?.products ?? emptyProducts;
  const movements = privateData?.movements ?? emptyMovements;
  const publicProducts = publicSnapshot?.products ?? emptyProducts;
  const showCatalog = isPublicCatalogMode || activeTab === 'client_catalog';

  useEffect(() => {
    if (isPublicCatalogMode) return;
    const controller = new AbortController();
    void StorageService.getPublicBusiness(controller.signal).then(({ business }) => {
      if (!controller.signal.aborted && business) setBusinessBrand(business);
    }).catch(() => {});
    return () => controller.abort();
  }, [isPublicCatalogMode]);

  useEffect(() => {
    if (!mobileMenuOpen) return;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMobileMenuOpen(false);
    };
    window.addEventListener('keydown', closeOnEscape);
    return () => window.removeEventListener('keydown', closeOnEscape);
  }, [mobileMenuOpen]);
  const categories = useMemo(() => Array.from(new Set([...DEFAULT_CATEGORIES, ...products.map(product => product.category)])).sort(), [products]);
  const availableTags = useMemo(() => Array.from(new Set([...DEFAULT_TAGS, ...products.flatMap(product => product.tags)])).sort(), [products]);
  const publicCategories = useMemo(() => Array.from(new Set(publicProducts.map(product => product.category))).sort(), [publicProducts]);

  const endSession = useCallback((notice = '') => {
    setCurrentUser(null);
    setSessionNotice(notice);
    setPrivateSnapshot(undefined);
    setBackupFolder(undefined);
    setPendingMovement(undefined);
    setActiveTab('dashboard');
    setMobileMenuOpen(false);
    setActiveTagFilter(null);
    setGlobalSearch('');
    setIsProductModalOpen(false);
    setProductToEdit(null);
    setScannedProductCode('');
    setIsScannerOpen(false);
    setIsBarcodeModalOpen(false);
    setBarcodeSelectedProduct(null);
    setIsStockMovementModalOpen(false);
    setToasts([]);
  }, []);

  useSessionActivity(currentUser, endSession);

  useEffect(() => {
    if (!account) return;
    try {
      const raw = sessionStorage.getItem(pendingMovementKey(account));
      if (!raw) return;
      const input = JSON.parse(raw) as MovementInput;
      if (typeof input?.productId === 'string' && typeof input.reason === 'string' &&
          ['ENTRADA', 'SALIDA', 'AJUSTE', 'MERMA'].includes(input.type) && Number.isSafeInteger(input.quantity)) {
        setPendingMovement({ account, input });
      }
    } catch { /* La aplicación sigue funcionando si el navegador restringe el almacenamiento de sesión. */ }
  }, [account]);

  const showToast = useCallback((message: string, type: 'success' | 'error' | 'info' = 'success') => {
    const id = Date.now().toString() + Math.random().toString();
    setToasts(prev => [...prev, { id, type, message }]);
    setTimeout(() => setToasts(prev => prev.filter(toast => toast.id !== id)), 3500);
  }, []);

  const refreshPrivateData = useCallback(async (revision = -1, signal?: AbortSignal) => {
    const snapshot = await StorageService.getSnapshot(false, revision, signal);
    if (snapshot.products && !signal?.aborted) {
      setPrivateSnapshot(previous => previous?.account === account && previous.revision > snapshot.revision
        ? previous : { ...snapshot, account });
    }
    return snapshot.revision;
  }, [account]);

  useEffect(() => {
    if (isPublicCatalogMode) return;
    let cancelled = false;
    (async () => {
      try {
        const [user, setup] = await Promise.all([AuthService.getCurrentUser(), AuthService.getSetupStatus()]);
        if (!cancelled) {
          setCurrentUser(user);
          setNeedsSetup(setup.needsSetup);
          setAuthStatusError('');
        }
      } catch (cause) {
        if (!cancelled) {
          setAuthStatusError(cause instanceof Error ? cause.message : 'No se pudo conectar con el servidor.');
        }
      } finally {
        if (!cancelled) setAuthChecked(true);
      }
    })();
    return () => { cancelled = true; };
  }, [isPublicCatalogMode]);

  useEffect(() => {
    if (!showCatalog && !account) return;
    const controller = new AbortController();
    let revision = -1;
    let timer: ReturnType<typeof setTimeout>;
    const refresh = async () => {
      try {
        if (showCatalog) {
          const snapshot = await StorageService.getSnapshot(true, revision, controller.signal);
          if (controller.signal.aborted) return;
          if (snapshot.products) setPublicSnapshot(snapshot);
          setPublicCatalogError('');
          revision = snapshot.revision;
        } else {
          revision = await refreshPrivateData(revision, controller.signal);
        }
      } catch (cause) {
        if (controller.signal.aborted) return;
        if (!showCatalog && cause instanceof ApiError && cause.status === 401) {
          endSession('Tu sesión terminó. Vuelve a iniciar sesión.');
          return;
        }
        if (showCatalog) setPublicCatalogError('No se pudo actualizar el catálogo. Volveremos a intentarlo.');
        else if (revision === -1) showToast('No se pudo cargar el inventario. Volveremos a intentarlo.', 'error');
      }
      if (!controller.signal.aborted) timer = setTimeout(refresh, 3000);
    };
    void refresh();
    return () => { controller.abort(); clearTimeout(timer); };
  }, [account, showCatalog, refreshPrivateData, showToast, endSession]);

  useEffect(() => {
    if (!currentUser || currentUser.role === 'admin') return;
    if (activeTab === 'kardex' || activeTab === 'users' || activeTab === 'business') setActiveTab('dashboard');
  }, [activeTab, currentUser]);

  const isAdmin = currentUser?.role === 'admin';

  useEffect(() => {
    if (!isAdmin || !backupFolder || privateData?.revision === undefined) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      try {
        const snapshot = await StorageService.getBackup(controller.signal);
        if (controller.signal.aborted) return;
        const file = await backupFolder.getFileHandle('Respaldo_MYS_ultimo.json', { create: true });
        if (controller.signal.aborted) return;
        const stream = await file.createWritable();
        try {
          await stream.write(JSON.stringify(snapshot, null, 2));
          if (controller.signal.aborted) await stream.abort();
          else await stream.close();
        } catch (cause) {
          await stream.abort().catch(() => {});
          throw cause;
        }
      } catch {
        if (controller.signal.aborted) return;
        setBackupFolder(undefined);
        showToast('No se pudo guardar el respaldo automático. Vuelve a elegir la carpeta.', 'error');
      }
    }, 700);
    return () => { controller.abort(); clearTimeout(timer); };
  }, [isAdmin, backupFolder, privateData?.revision, showToast]);

  const handleGlobalSearch = (query: string) => {
    setGlobalSearch(query);
    if (query.trim().length > 0 && activeTab !== 'products') setActiveTab('products');
  };

  const handleSaveProduct = async (data: Omit<Product, 'id' | 'updatedAt'>, id?: string) => {
    if (!isAdmin) {
      showToast('Solo el administrador puede crear o editar productos.', 'error');
      throw new Error('Acceso denegado.');
    }
    try {
      const saved = id
        ? await StorageService.updateProduct(id, data, productToEdit?.updatedAt)
        : await StorageService.createProduct(data);
      void refreshPrivateData().catch(() => {});
      setProductToEdit(null);
      showToast(`“${saved.name}” ${id ? 'actualizado' : 'registrado'} correctamente.`);
    } catch (cause) {
      showToast(cause instanceof Error ? cause.message : 'No se pudo guardar el producto.', 'error');
      throw cause;
    }
  };

  const handleDeleteProduct = async (productId: string) => {
    if (!isAdmin) {
      showToast('Solo el administrador puede eliminar productos.', 'error');
      return;
    }
    const target = products.find(product => product.id === productId);
    if (!target || !window.confirm(`¿Eliminar “${target.name}” del catálogo?`)) return;
    try {
      await StorageService.deleteProduct(productId);
      void refreshPrivateData().catch(() => {});
      showToast(`“${target.name}” eliminado.`, 'info');
    } catch (cause) {
      showToast(cause instanceof Error ? cause.message : 'No se pudo eliminar el producto.', 'error');
    }
  };

  const handleProductVisibility = async (product: Product, visible: boolean) => {
    if (!isAdmin) return;
    try {
      await StorageService.setProductVisibility(product.id, visible);
      await refreshPrivateData().catch(() => {});
      showToast(visible ? 'Producto publicado en el catálogo.' : 'Producto oculto del catálogo.');
    } catch (cause) {
      showToast(cause instanceof Error ? cause.message : 'No se pudo actualizar la visibilidad.', 'error');
    }
  };

  const handleRecordStockMovement = async (productId: string, type: MovementType, quantity: number, reason: string) => {
    const input = { productId, type, quantity, reason };
    const rememberPending = (next: MovementInput | undefined) => {
      setPendingMovement(next ? { account, input: next } : undefined);
      try {
        const key = pendingMovementKey(account);
        if (next) sessionStorage.setItem(key, JSON.stringify(next));
        else sessionStorage.removeItem(key);
      } catch { /* El aviso sigue disponible en memoria. */ }
    };
    if (submittingMovement.current) throw new Error('Hay un movimiento en proceso.');
    if (pendingMovement?.account === account && JSON.stringify(pendingMovement.input) !== JSON.stringify(input)) {
      showToast('Confirma primero el movimiento pendiente.', 'error');
      throw new Error('Confirma primero el movimiento pendiente.');
    }
    submittingMovement.current = true;
    setRetryingMovement(true);
    rememberPending(input);
    try {
      await StorageService.recordMovement(input, account);
      rememberPending(undefined);
      void refreshPrivateData().catch(() => {});
      showToast('Movimiento registrado correctamente.');
    } catch (cause) {
      if (!(cause instanceof ApiError) || cause.code !== 'movement_unconfirmed') rememberPending(undefined);
      showToast(cause instanceof Error ? cause.message : 'No se pudo registrar el movimiento.', 'error');
      throw cause;
    } finally {
      submittingMovement.current = false;
      setRetryingMovement(false);
    }
  };

  const handleQuickAdjustStock = async (product: Product, delta: number) => {
    const type: MovementType = delta > 0 ? 'ENTRADA' : 'SALIDA';
    const reason = delta > 0 ? 'Compra rápida' : 'Venta rápida';
    await handleRecordStockMovement(product.id, type, Math.abs(delta), reason).catch(() => {});
  };

  const handleLoginSuccess = (session: UserSession) => {
    setCurrentUser(session);
    setSessionNotice('');
    setNeedsSetup(false);
    setAuthStatusError('');
  };

  const handleLogout = async () => {
    endSession();
    try { await AuthService.logout(); } catch { /* El estado local se limpia aunque falle la red. */ }
  };

  const handleOpenPrintBarcode = (product?: Product) => {
    setBarcodeSelectedProduct(product || products[0] || null);
    setIsBarcodeModalOpen(true);
  };

  const handleBackup = async () => {
    setBackingUp(true);
    try {
      const snapshot = await StorageService.getBackup();
      const url = URL.createObjectURL(new Blob([JSON.stringify(snapshot, null, 2)], { type: 'application/json' }));
      const link = document.createElement('a');
      link.href = url;
      link.download = `Respaldo_MYS_${snapshot.exportedAt.replace(/:/g, '-')}.json`;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (cause) {
      showToast(cause instanceof Error ? cause.message : 'No se pudo descargar el respaldo.', 'error');
    } finally {
      setBackingUp(false);
    }
  };

  const handleBackupFolder = async () => {
    if (backupFolder) { setBackupFolder(undefined); return; }
    try {
      const folder = await folderPicker.showDirectoryPicker?.({ mode: 'readwrite' });
      if (folder) setBackupFolder(folder);
    } catch (cause) {
      if (cause instanceof DOMException && cause.name === 'AbortError') return;
      showToast('No se pudo acceder a la carpeta de respaldo.', 'error');
    }
  };

  if (showCatalog) {
    return (
      <ClientCatalogView
        products={publicProducts}
        savedBusiness={publicSnapshot?.business}
        categories={publicCategories}
        loading={!publicSnapshot && !publicCatalogError}
        error={publicCatalogError}
        onBackToAdmin={!isPublicCatalogMode && currentUser ? () => setActiveTab('dashboard') : undefined}
      />
    );
  }

  if (!authChecked) {
    return <div className="min-h-screen flex items-center justify-center gap-2 text-sm text-slate-500"><LoaderCircle className="animate-spin" size={18} /> Conectando con MYS…</div>;
  }

  if (!currentUser) {
    return (
      <div className="relative">
        <LoginModal needsSetup={needsSetup} notice={sessionNotice} business={businessBrand} onLoginSuccess={handleLoginSuccess} />
        {authStatusError && (
          <div role="alert" className="fixed top-4 left-1/2 -translate-x-1/2 z-[60] w-[calc(100%-2rem)] max-w-xl rounded-lg bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-800">
            {authStatusError}{' '}
            <button type="button" onClick={() => window.location.reload()} className="font-semibold underline">Reintentar</button>
          </div>
        )}
        <div className="fixed bottom-4 left-0 right-0 text-center z-50">
          <a
            href="/catalogo"
            className="px-4 py-2 bg-white/90 hover:bg-white text-slate-800 text-xs font-bold rounded-full shadow-lg border border-slate-300 transition"
          >
            Ver catálogo público de productos
          </a>
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-dvh flex-col overflow-hidden" style={{ background: '#f4f5f8' }}>
      <div className="pointer-events-none fixed inset-x-3 top-4 z-50 flex flex-col gap-2 sm:left-auto sm:right-4 sm:w-full sm:max-w-xs no-print">
        {toasts.map(toast => (
          <div key={toast.id} className="pointer-events-auto px-4 py-3 rounded-lg shadow-md flex items-center gap-2.5 text-xs font-semibold animate-fade-in" style={{
            background: toast.type === 'error' ? '#fef2f2' : '#ffffff',
            border: `1px solid ${toast.type === 'success' ? '#bbf7d0' : toast.type === 'error' ? '#fecaca' : '#e5e7eb'}`,
            color: toast.type === 'success' ? '#15803d' : toast.type === 'error' ? '#dc2626' : '#374151',
          }}>
            {toast.type === 'success' && <CheckCircle2 size={14} className="flex-shrink-0" />}
            {toast.type === 'error' && <AlertCircle size={14} className="flex-shrink-0" />}
            {toast.type === 'info' && <Info size={14} className="flex-shrink-0" />}
            <span className="flex-1">{toast.message}</span>
          </div>
        ))}
      </div>

      <TopNav
        currentUser={currentUser}
        business={businessBrand}
        mobileMenuOpen={mobileMenuOpen}
        onToggleMobileMenu={() => setMobileMenuOpen(open => !open)}
        searchQuery={globalSearch}
        onSearchChange={handleGlobalSearch}
        onLogout={() => { setMobileMenuOpen(false); void handleLogout(); }}
        onOpenScanner={() => { setMobileMenuOpen(false); setIsScannerOpen(true); }}
        onOpenClientCatalog={() => { setMobileMenuOpen(false); setActiveTab('client_catalog'); }}
        onBackup={() => { void handleBackup(); }}
        backingUp={backingUp}
        onBackupFolder={folderPicker.showDirectoryPicker ? () => { void handleBackupFolder(); } : undefined}
        backupFolderName={backupFolder?.name}
      />
      {pendingMovement?.account === account && (
        <div role="status" className="z-[55] flex flex-wrap items-center justify-center gap-2 border-b border-amber-200 bg-amber-50 px-4 py-2 text-sm text-amber-950">
          El último movimiento está pendiente de confirmación.
          <button type="button" disabled={retryingMovement} className="rounded bg-amber-200 px-2 py-1 font-semibold disabled:opacity-60" onClick={() => {
            const { productId, type, quantity, reason } = pendingMovement.input;
            void handleRecordStockMovement(productId, type, quantity, reason).catch(() => {});
          }}>{retryingMovement ? 'Verificando…' : 'Reintentar confirmación'}</button>
        </div>
      )}

      <div className="flex min-h-0 flex-1 overflow-hidden">
        {mobileMenuOpen && (
          <button type="button" aria-label="Cerrar menú" onClick={() => setMobileMenuOpen(false)} className="fixed inset-0 z-40 bg-slate-950/50 md:hidden no-print" />
        )}
        <Sidebar
          activeTab={activeTab}
          mobileOpen={mobileMenuOpen}
          onCloseMobile={() => setMobileMenuOpen(false)}
          setActiveTab={tab => { setMobileMenuOpen(false); setActiveTab(tab); setActiveTagFilter(null); }}
          onOpenScanner={() => { setMobileMenuOpen(false); setIsScannerOpen(true); }}
          onNewProduct={() => { if (isAdmin) { setMobileMenuOpen(false); setProductToEdit(null); setIsProductModalOpen(true); } }}
          isAdmin={Boolean(isAdmin)}
        />

        <main className="min-w-0 flex-1 overflow-y-auto px-3 py-4 sm:px-6 sm:py-5" style={{ background: '#f4f5f8' }}>
          <div className="max-w-7xl mx-auto">
            {!privateData && activeTab !== 'users' && activeTab !== 'business' && (
              <p role="status" className="flex items-center gap-2 rounded-xl border border-slate-200 bg-white p-4 text-sm text-slate-700">
                <LoaderCircle size={17} aria-hidden="true" className="motion-safe:animate-spin text-red-700" />
                Cargando inventario…
              </p>
            )}
            {privateData && activeTab === 'dashboard' && (
              <Dashboard
                products={products}
                movements={movements}
                setActiveTab={setActiveTab}
                onSelectProduct={product => { if (isAdmin) { setProductToEdit(product); setIsProductModalOpen(true); } else { setActiveTab('products'); } }}
                isAdmin={Boolean(isAdmin)}
              />
            )}
            {privateData && activeTab === 'products' && (
              <ProductList
                products={products}
                categories={categories}
                availableTags={availableTags}
                activeTagFilter={activeTagFilter}
                globalSearch={globalSearch}
                onClearTagFilter={() => setActiveTagFilter(null)}
                onImported={() => { void refreshPrivateData().catch(() => {}); }}
                onNewProduct={() => { if (isAdmin) { setProductToEdit(null); setIsProductModalOpen(true); } }}
                onEditProduct={product => { if (isAdmin) { setProductToEdit(product); setIsProductModalOpen(true); } }}
                onDeleteProduct={productId => { void handleDeleteProduct(productId); }}
                onSetVisibility={handleProductVisibility}
                onQuickAdjustStock={(product, delta) => { void handleQuickAdjustStock(product, delta); }}
                onPrintBarcode={product => handleOpenPrintBarcode(product)}
                isAdmin={Boolean(isAdmin)}
              />
            )}
            {privateData && activeTab === 'kardex' && isAdmin && (
              <KardexView
                movements={movements}
                onNewMovementClick={() => {
                  setIsStockMovementModalOpen(true);
                }}
              />
            )}
            {activeTab === 'users' && isAdmin && <UsersView currentUsername={currentUser.username} />}
            {activeTab === 'business' && isAdmin && <BusinessView onSaved={setBusinessBrand} />}
            {privateData && activeTab === 'barcodes' && (
              <BarcodeGeneratorModal isOpen onClose={() => setActiveTab('products')} products={products} initialSelectedProduct={barcodeSelectedProduct} />
            )}
          </div>
        </main>
      </div>

      {isAdmin && (
        <ProductModal
          isOpen={isProductModalOpen}
          onClose={() => { setIsProductModalOpen(false); setProductToEdit(null); setScannedProductCode(''); }}
          productToEdit={productToEdit}
          initialCode={scannedProductCode}
          categories={categories}
          availableTags={availableTags}
          onSave={handleSaveProduct}
        />
      )}

      <BarcodeScannerModal
        isOpen={isScannerOpen}
        onClose={() => setIsScannerOpen(false)}
        products={products}
        isAdmin={Boolean(isAdmin)}
        onRecordStockMovement={handleRecordStockMovement}
        onRegisterNewWithCode={code => {
          if (isAdmin) { setProductToEdit(null); setScannedProductCode(code); setIsProductModalOpen(true); }
          else showToast('Solo el administrador puede registrar nuevos productos.', 'error');
        }}
      />

      {isBarcodeModalOpen && activeTab !== 'barcodes' && (
        <BarcodeGeneratorModal isOpen onClose={() => setIsBarcodeModalOpen(false)} products={products} initialSelectedProduct={barcodeSelectedProduct} />
      )}

      {isAdmin && (
        <StockMovementModal
          isOpen={isStockMovementModalOpen}
          onClose={() => setIsStockMovementModalOpen(false)}
          products={products}
          onConfirm={handleRecordStockMovement}
        />
      )}
    </div>
  );
}

export default App;
