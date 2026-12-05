import React from 'react';
import {
  Home,
  Package,
  Layers,
  ShoppingCart,
  Box,
  FileText,
  History,
  QrCode,
  BarChart2,
  Plus,
  ScanLine,
  Eye,
  UserCog,
  Store,
  X,
} from 'lucide-react';
import { ActiveTab } from '../types';

interface SidebarProps {
  activeTab: ActiveTab;
  setActiveTab: (tab: ActiveTab) => void;
  onOpenScanner: () => void;
  onNewProduct: () => void;
  isAdmin?: boolean;
  mobileOpen: boolean;
  onCloseMobile: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  activeTab,
  setActiveTab,
  onOpenScanner,
  onNewProduct,
  isAdmin = false,
  mobileOpen,
  onCloseMobile,
}) => {
  const menuItems = [
    { id: 'dashboard', label: 'Panel de Control', icon: <Home size={16} /> },
    { id: 'products', label: 'Artículos / Catálogo', icon: <Package size={16} /> },
    { id: 'kardex', label: 'Kardex / Movimientos', icon: <History size={16} /> },
    { id: 'barcodes', label: 'Imprimir QR / Barras', icon: <QrCode size={16} /> },
    { id: 'client_catalog', label: 'Catálogo Clientes', icon: <Eye size={16} /> },
    ...(isAdmin ? [
      { id: 'users', label: 'Usuarios', icon: <UserCog size={16} /> },
      { id: 'business', label: 'Información del negocio', icon: <Store size={16} /> },
    ] : []),
  ];
  const visibleMenuItems = menuItems.filter(item => isAdmin || item.id !== 'kardex');

  return (
    <aside
      id="inventory-navigation"
      className={`fixed inset-y-0 left-0 z-[45] h-dvh w-[min(18rem,85vw)] shrink-0 flex-col select-none no-print md:static md:z-auto md:flex md:h-full md:w-[200px] ${mobileOpen ? 'flex' : 'hidden'}`}
      style={{
        background: '#192231',
        borderRight: '1px solid #111827',
      }}
    >
      <div className="flex items-center justify-between border-b border-slate-700 px-4 py-2 md:hidden">
        <span className="text-sm font-semibold text-slate-100">Menú de inventario</span>
        <button type="button" aria-label="Cerrar navegación" onClick={onCloseMobile} className="grid size-11 place-items-center rounded-lg text-slate-200"><X size={20} /></button>
      </div>
      {/* Navigation List */}
      <nav className="flex-1 py-3 px-2 space-y-0.5 overflow-y-auto">
        {visibleMenuItems.map(item => {
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => setActiveTab(item.id as ActiveTab)}
              aria-current={isActive ? 'page' : undefined}
              className="flex min-h-11 w-full items-center gap-3 rounded px-3 py-2 text-left text-sm font-medium transition-colors md:min-h-0 md:text-xs"
              style={{
                color: isActive ? '#38bdf8' : '#94a3b8',
                background: isActive ? '#0f172a' : 'transparent',
                fontWeight: isActive ? 600 : 500,
              }}
            >
              <span style={{ color: isActive ? '#38bdf8' : '#64748b' }}>
                {item.icon}
              </span>
              <span>{item.label}</span>
            </button>
          );
        })}

        {/* Subtle decorative section */}
        <div style={{ height: 1, background: '#334155', margin: '14px 8px', opacity: 0.4 }} />

        <div className="px-3 py-1">
          <p style={{ fontSize: 10, fontWeight: 700, color: '#64748b', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
            Acciones Rápidas
          </p>
        </div>

        {isAdmin && (
          <button
            onClick={onNewProduct}
            className="w-full flex items-center gap-2.5 px-3 py-2 rounded text-xs text-left transition-colors"
            style={{ color: '#cbd5e1' }}
            onMouseEnter={e => (e.currentTarget.style.background = '#0f172a')}
            onMouseLeave={e => (e.currentTarget.style.background = 'transparent')}
          >
            <Plus size={15} style={{ color: '#38bdf8' }} />
            <span>+ Nuevo Artículo</span>
          </button>
        )}

        <button
          onClick={onOpenScanner}
          className="w-full flex items-center gap-2.5 px-3 py-2 rounded text-xs text-left transition-colors"
          style={{ color: '#cbd5e1' }}
          onMouseEnter={e => (e.currentTarget.style.background = '#0f172a')}
          onMouseLeave={e => (e.currentTarget.style.background = 'transparent')}
        >
          <ScanLine size={15} style={{ color: '#38bdf8' }} />
          <span>Escanear con Cámara</span>
        </button>
      </nav>

      {/* Footer Info */}
      <div
        className="p-3 border-t text-center"
        style={{ borderColor: '#334155' }}
      >
        <span style={{ fontSize: 10, color: '#64748b' }}>
          MYS v2.0 • PWA Cloud
        </span>
      </div>
    </aside>
  );
};
