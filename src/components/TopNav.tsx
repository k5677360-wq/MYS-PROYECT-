import React, { useState } from 'react';
import { Search, Settings, HelpCircle, ChevronDown, User, Bell, Eye } from 'lucide-react';
import { UserSession } from '../types';

interface TopNavProps {
  currentUser: UserSession;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  onLogout: () => void;
  onOpenScanner: () => void;
  onOpenClientCatalog: () => void;
  onBackup: () => void;
  backingUp: boolean;
  onBackupFolder?: () => void;
  backupFolderName?: string;
}

export const TopNav: React.FC<TopNavProps> = ({
  currentUser,
  searchQuery,
  onSearchChange,
  onLogout,
  onOpenScanner,
  onOpenClientCatalog,
  onBackup,
  backingUp,
  onBackupFolder,
  backupFolderName,
}) => {
  const [logoOk, setLogoOk] = useState(true);
  const [userDropdown, setUserDropdown] = useState(false);

  return (
    <header
      className="w-full flex items-center justify-between px-4 z-30 no-print"
      style={{
        height: 50,
        background: '#ffffff',
        borderBottom: '1px solid #e5e7eb',
      }}
    >
      {/* Left: Brand + Dropdown Chevron like Zoho */}
      <div className="flex items-center gap-3">
        <div className="flex items-center gap-2 cursor-pointer">
          <div
            className="flex items-center justify-center rounded overflow-hidden"
            style={{ width: 30, height: 30 }}
          >
            {logoOk ? (
              <img
                src="/logo.png"
                alt="MS Logo"
                className="max-h-7 max-w-7 object-contain"
                onError={() => setLogoOk(false)}
              />
            ) : (
              <div
                className="w-7 h-7 rounded flex items-center justify-center text-white font-black text-xs"
                style={{ background: '#c0392b' }}
              >
                MYS
              </div>
            )}
          </div>
          <div className="flex items-center gap-1">
            <span style={{ fontSize: 16, fontWeight: 800, color: '#111827', letterSpacing: '-0.02em' }}>
              MY<span style={{ color: '#c0392b' }}>S</span>
            </span>
            <ChevronDown size={14} style={{ color: '#6b7280' }} />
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
      <div className="flex items-center gap-3">
        {/* Client Catalog Button */}
        <button
          onClick={onOpenClientCatalog}
          className="inline-flex items-center gap-1.5 px-3 py-1 rounded text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-300 hover:bg-emerald-100 transition shadow-2xs"
          title="Abrir la subpágina que ven los clientes"
        >
          <Eye size={13} />
          <span className="hidden sm:inline">Catálogo Clientes</span>
        </button>

        {/* Scanner quick button */}
        <button
          onClick={onOpenScanner}
          className="hidden md:inline-flex items-center gap-1.5 px-3 py-1 rounded text-xs font-semibold text-white transition"
          style={{ background: '#c0392b' }}
        >
          Escanear
        </button>

        {/* User profile with dropdown */}
        <div className="relative">
          <button
            onClick={() => setUserDropdown(!userDropdown)}
            className="flex items-center gap-2 py-1 px-1.5 rounded hover:bg-gray-100 transition"
          >
            <div
              className="w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold text-white"
              style={{ background: '#1e293b' }}
            >
              {currentUser.name.charAt(0)}
            </div>
            <span className="hidden sm:inline text-xs font-medium text-gray-700">
              {currentUser.name}
            </span>
            <ChevronDown size={13} style={{ color: '#6b7280' }} />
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
        <button className="text-gray-500 hover:text-gray-800 p-1" title="Configuración">
          <Settings size={16} />
        </button>

        {/* Help icon */}
        <button className="text-gray-500 hover:text-gray-800 p-1" title="Ayuda">
          <HelpCircle size={16} />
        </button>
      </div>
    </header>
  );
};
