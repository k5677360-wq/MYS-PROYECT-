import React, { useState } from 'react';
import { Search, Settings, HelpCircle, ChevronDown, Eye, Menu, ScanLine } from 'lucide-react';
import { UserSession } from '../types';
import { BusinessProfile, DEFAULT_BUSINESS } from '../types/business';

interface TopNavProps {
  currentUser: UserSession;
  business?: BusinessProfile | null;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  onLogout: () => void;
  onOpenScanner: () => void;
  onOpenClientCatalog: () => void;
  onBackup: () => void;
  backingUp: boolean;
  onBackupFolder?: () => void;
  backupFolderName?: string;
  mobileMenuOpen: boolean;
  onToggleMobileMenu: () => void;
}

export const TopNav: React.FC<TopNavProps> = ({
  currentUser,
  business = DEFAULT_BUSINESS,
  searchQuery,
  onSearchChange,
  onLogout,
  onOpenScanner,
  onOpenClientCatalog,
  onBackup,
  backingUp,
  onBackupFolder,
  backupFolderName,
  mobileMenuOpen,
  onToggleMobileMenu,
}) => {
  const [failedLogo, setFailedLogo] = useState('');
  const [userDropdown, setUserDropdown] = useState(false);
  const businessName = business?.name || DEFAULT_BUSINESS.name;
  const logo = business?.logo || '/logo.png';

  return (
    <header
      className="z-30 flex min-h-14 w-full shrink-0 items-center justify-between gap-1 px-1.5 no-print sm:gap-2 sm:px-4 md:min-h-[50px]"
      style={{
        background: '#ffffff',
        borderBottom: '1px solid #e5e7eb',
      }}
    >
      {/* Brand and mobile navigation */}
      <div className="flex min-w-0 flex-1 items-center gap-0.5 sm:flex-initial sm:gap-3">
        <button type="button" aria-label="Abrir menú" aria-expanded={mobileMenuOpen} aria-controls="inventory-navigation" onClick={onToggleMobileMenu} className="grid size-10 shrink-0 place-items-center rounded-lg text-slate-700 hover:bg-slate-100 sm:size-11 md:hidden">
          <Menu size={21} />
        </button>
        <div className="flex min-w-0 shrink items-center gap-1.5 sm:gap-2">
          <div
            className="flex size-9 shrink-0 items-center justify-center overflow-hidden rounded-lg sm:size-11 sm:rounded-xl"
            style={{ background: '#0b0b0d' }}
          >
            {failedLogo !== logo ? (
              <img
                src={logo}
                alt={'Logotipo de ' + businessName}
                className="size-full object-contain"
                onError={() => setFailedLogo(logo)}
              />
            ) : (
              <div
                className="w-7 h-7 rounded flex items-center justify-center text-white font-black text-xs"
                style={{ background: '#c0392b' }}
              >
                {businessName.slice(0, 3).toUpperCase()}
              </div>
            )}
          </div>
          <div className="flex min-w-0 items-center gap-1">
            <span title={businessName} className="max-w-[clamp(5rem,34vw,11rem)] truncate text-[15px] font-extrabold tracking-tight text-slate-900 sm:max-w-none sm:text-[19px]">
              {businessName}
            </span>
            <ChevronDown size={14} className="hidden md:block" style={{ color: '#6b7280' }} />
          </div>
        </div>
      </div>

      {/* Center: Search input (exact Zoho style) */}
      <div className="hidden sm:flex items-center flex-1 max-w-md mx-6">
        <div
          className="w-full flex items-center gap-2 px-3 py-1 rounded"
          style={{
            background: '#ffffff',
            border: '1px solid #d1d5db',
            height: 32,
          }}
        >
          <Search size={14} style={{ color: '#9ca3af' }} />
          <input
            type="text"
            value={searchQuery}
            onChange={e => onSearchChange(e.target.value)}
            placeholder="Buscar productos, SKUs, clientes..."
            className="w-full text-xs font-normal"
            style={{
              outline: 'none',
              background: 'transparent',
              color: '#374151',
            }}
          />
        </div>
      </div>

      {/* Right: User + Quick Action + Help + Settings */}
      <div className="flex shrink-0 items-center gap-0.5 sm:gap-3">
        {/* Client Catalog Button */}
        <button
          onClick={onOpenClientCatalog}
          className="hidden min-h-11 min-w-10 items-center justify-center gap-1.5 rounded bg-emerald-50 px-2 py-1 text-xs font-semibold text-emerald-700 shadow-2xs transition hover:bg-emerald-100 md:inline-flex md:min-h-0 md:min-w-0 md:px-3"
          title="Abrir la subpágina que ven los clientes"
          aria-label="Catálogo Clientes"
        >
          <Eye size={13} />
          <span className="hidden sm:inline">Catálogo Clientes</span>
        </button>

        {/* Scanner quick button */}
        <button
          onClick={onOpenScanner}
          className="inline-flex min-h-10 min-w-10 items-center justify-center gap-1.5 rounded px-2 py-1 text-xs font-semibold text-white transition sm:min-h-11 sm:px-2.5 md:min-h-0 md:px-3"
          style={{ background: '#c0392b' }}
        >
          <ScanLine size={15} aria-hidden="true" /><span className="hidden sm:inline">Escanear</span>
        </button>

        {/* User profile with dropdown */}
        <div className="relative">
          <button
            onClick={() => setUserDropdown(!userDropdown)}
            aria-label="Menú de la cuenta"
            aria-expanded={userDropdown}
            className="flex min-h-10 items-center gap-0.5 rounded px-1 py-1 transition hover:bg-gray-100 sm:min-h-11 sm:gap-2 sm:px-1.5 md:min-h-0"
          >
            <div
              className="w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold text-white"
              style={{ background: '#1e293b' }}
            >
              {currentUser.name.charAt(0)}
            </div>
            <span className="hidden max-w-32 truncate text-xs font-medium text-gray-700 sm:inline">
              {currentUser.name}
            </span>
            <ChevronDown size={13} className="hidden sm:block" style={{ color: '#6b7280' }} />
          </button>

          {userDropdown && (
            <div
              className="absolute right-0 mt-1 w-44 rounded-md shadow-lg py-1 z-50"
              style={{ background: '#ffffff', border: '1px solid #e5e7eb' }}
            >
              <div className="px-3 py-2 border-b border-gray-100">
                <p className="text-xs font-bold text-gray-800">{currentUser.name}</p>
                <p className="text-[10px] text-gray-500 capitalize">{currentUser.role}</p>
              </div>
              {currentUser.role === 'admin' && (
                <button
                  onClick={onBackup}
                  disabled={backingUp}
                  className="w-full text-left px-3 py-2 text-xs text-slate-700 hover:bg-gray-50 disabled:opacity-60"
                >
                  {backingUp ? 'Preparando respaldo…' : 'Descargar respaldo'}
                </button>
              )}
              {currentUser.role === 'admin' && onBackupFolder && (
                <button
                  onClick={onBackupFolder}
                  className="w-full text-left px-3 py-2 text-xs text-slate-700 hover:bg-gray-50"
                  title={backupFolderName}
                >
                  {backupFolderName ? 'Detener respaldo automático' : 'Elegir carpeta de respaldo'}
                </button>
              )}
              <button
                onClick={onLogout}
                className="w-full text-left px-3 py-2 text-xs text-red-600 hover:bg-gray-50 font-medium"
              >
                Cerrar Sesión
              </button>
            </div>
          )}
        </div>

        {/* Settings icon */}
        <button className="hidden p-1 text-gray-500 hover:text-gray-800 lg:block" title="Configuración">
          <Settings size={16} />
        </button>

        {/* Help icon */}
        <button className="hidden p-1 text-gray-500 hover:text-gray-800 lg:block" title="Ayuda">
          <HelpCircle size={16} />
        </button>
      </div>
    </header>
  );
};
