import React, { useState } from 'react';
import { 
  LayoutDashboard, 
  Package, 
  History, 
  Barcode, 
  QrCode, 
  LogOut, 
  Wifi, 
  Plus,
  Tag
} from 'lucide-react';
import { ActiveTab, UserSession } from '../types';

interface NavbarProps {
  activeTab: ActiveTab;
  setActiveTab: (tab: ActiveTab) => void;
  currentUser: UserSession;
  onLogout: () => void;
  onOpenScanner: () => void;
  onNewProduct: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  activeTab,
  setActiveTab,
  currentUser,
  onLogout,
  onOpenScanner,
  onNewProduct,
}) => {
  const [logoLoaded, setLogoLoaded] = useState(true);

  return (
    <>
      {/* Top Professional Tech Header (Negro, Rojo y Plata) */}
      <header className="sticky top-0 z-40 bg-slate-950 text-white border-b border-slate-800 shadow-lg no-print">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          {/* Logo & Brand */}
          <div className="flex items-center gap-3">
            {/* Real Logo Image */}
            <div className="h-10 w-auto max-w-[140px] flex items-center justify-center bg-white/5 rounded-lg p-1 border border-slate-700/60">
              {logoLoaded ? (
                <img
                  src="/logo.png"
                  alt="Logotipo MS"
                  className="h-8 w-auto object-contain"
                  onError={() => setLogoLoaded(false)}
                />
              ) : (
                <div className="flex items-center gap-1.5 px-2">
                  <span className="font-black text-white text-base tracking-wider">MS</span>
                  <span className="w-1.5 h-1.5 rounded-full bg-red-600" />
                </div>
              )}
            </div>

            <div>
              <div className="flex items-center gap-2">
                <span className="font-black text-base sm:text-lg text-white tracking-tight">
                  MS <span className="text-red-500 font-bold">Tech</span>
                </span>
                <span className="inline-flex items-center gap-1 text-[10px] font-bold bg-slate-800 text-slate-300 px-2 py-0.5 rounded-md border border-slate-700">
                  <span className="w-1.5 h-1.5 rounded-full bg-red-500 animate-pulse" /> PWA Online
                </span>
              </div>
              <p className="text-[11px] text-slate-400 hidden sm:block font-medium">
                Control de Stock, Tablets, Cámaras, Trípodes & Laptops
              </p>
            </div>
          </div>

          {/* Desktop Navigation Links */}
          <nav className="hidden md:flex items-center gap-1 bg-slate-900/90 p-1 rounded-xl border border-slate-800">
            <button
              onClick={() => setActiveTab('dashboard')}
              className={`flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all ${
                activeTab === 'dashboard'
                  ? 'bg-red-600 text-white shadow-sm'
                  : 'text-slate-300 hover:text-white hover:bg-slate-800'
              }`}
            >
              <LayoutDashboard className="w-4 h-4" />
              Panel General
            </button>

            <button
              onClick={() => setActiveTab('products')}
              className={`flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all ${
                activeTab === 'products'
                  ? 'bg-red-600 text-white shadow-sm'
                  : 'text-slate-300 hover:text-white hover:bg-slate-800'
              }`}
            >
              <Package className="w-4 h-4" />
              Catálogo Tech
            </button>

            <button
              onClick={() => setActiveTab('kardex')}
              className={`flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all ${
                activeTab === 'kardex'
                  ? 'bg-red-600 text-white shadow-sm'
                  : 'text-slate-300 hover:text-white hover:bg-slate-800'
              }`}
            >
              <History className="w-4 h-4" />
              Kardex
            </button>

            <button
              onClick={() => setActiveTab('barcodes')}
              className={`flex items-center gap-2 px-3.5 py-1.5 rounded-lg text-xs font-bold transition-all ${
                activeTab === 'barcodes'
                  ? 'bg-red-600 text-white shadow-sm'
                  : 'text-slate-300 hover:text-white hover:bg-slate-800'
              }`}
            >
              <QrCode className="w-4 h-4" />
              Imprimir QR / Barras
            </button>
          </nav>

          {/* Quick Actions & User Profile */}
          <div className="flex items-center gap-2 sm:gap-3">
            {/* Quick Action: New Product */}
            <button
              onClick={onNewProduct}
              className="hidden sm:inline-flex items-center gap-1.5 px-3 py-2 bg-slate-800 hover:bg-slate-700 text-slate-100 text-xs font-bold rounded-xl border border-slate-700 transition active:scale-95 shadow-sm"
              title="Registrar nuevo producto tecnológico"
            >
              <Plus className="w-4 h-4 text-red-400" />
              <span>Nuevo Producto</span>
            </button>

            {/* Quick Action: Camera Scanner in Solid Red */}
            <button
              onClick={onOpenScanner}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 bg-red-600 hover:bg-red-700 active:scale-95 text-white text-xs font-black rounded-xl shadow-lg shadow-red-900/40 transition-all border border-red-500"
              title="Escanear con la cámara del celular o webcam"
            >
              <QrCode className="w-4 h-4" />
              <span>Escanear</span>
            </button>

            {/* User Session Info & Logout */}
            <div className="flex items-center gap-2.5 border-l border-slate-800 pl-3">
              <div className="hidden lg:flex flex-col text-right">
                <span className="text-xs font-bold text-white">{currentUser.name}</span>
                <span className="text-[10px] uppercase font-bold text-red-400 tracking-wider">
                  MYS • {currentUser.role}
                </span>
              </div>
              <button
                onClick={onLogout}
                className="p-2 text-slate-400 hover:text-red-400 hover:bg-slate-800 rounded-xl transition"
                title="Cerrar sesión"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </header>

      {/* Mobile Bottom Navigation Bar (High Contrast Native Style) */}
      <div className="md:hidden fixed bottom-0 left-0 right-0 z-40 bg-slate-950/95 backdrop-blur-md border-t border-slate-800 px-2 py-1.5 flex items-center justify-around no-print pb-safe">
        <button
          onClick={() => setActiveTab('dashboard')}
          className={`flex flex-col items-center py-1 px-2.5 rounded-xl transition ${
            activeTab === 'dashboard' ? 'text-red-500 font-bold' : 'text-slate-400 font-medium'
          }`}
        >
          <LayoutDashboard className="w-5 h-5" />
          <span className="text-[10px] mt-0.5">Inicio</span>
        </button>

        <button
          onClick={() => setActiveTab('products')}
          className={`flex flex-col items-center py-1 px-2.5 rounded-xl transition ${
            activeTab === 'products' ? 'text-red-500 font-bold' : 'text-slate-400 font-medium'
          }`}
        >
          <Package className="w-5 h-5" />
          <span className="text-[10px] mt-0.5">Catálogo</span>
        </button>

        {/* Center Scanner Button in Solid Red */}
        <button
          onClick={onOpenScanner}
          className="flex flex-col items-center -mt-6 bg-red-600 hover:bg-red-700 text-white p-3.5 rounded-full shadow-lg shadow-red-600/50 active:scale-90 transition transform ring-4 ring-slate-950"
          title="Escanear Código Móvil"
        >
          <QrCode className="w-6 h-6" />
        </button>

        <button
          onClick={() => setActiveTab('kardex')}
          className={`flex flex-col items-center py-1 px-2.5 rounded-xl transition ${
            activeTab === 'kardex' ? 'text-red-500 font-bold' : 'text-slate-400 font-medium'
          }`}
        >
          <History className="w-5 h-5" />
          <span className="text-[10px] mt-0.5">Kardex</span>
        </button>

        <button
          onClick={() => setActiveTab('barcodes')}
          className={`flex flex-col items-center py-1 px-2.5 rounded-xl transition ${
            activeTab === 'barcodes' ? 'text-red-500 font-bold' : 'text-slate-400 font-medium'
          }`}
        >
          <Barcode className="w-5 h-5" />
          <span className="text-[10px] mt-0.5">Etiquetas</span>
        </button>
      </div>
    </>
  );
};
