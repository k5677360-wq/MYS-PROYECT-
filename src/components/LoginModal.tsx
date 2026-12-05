import React, { useState } from 'react';
import { Lock, User, KeyRound, AlertCircle, ShieldCheck } from 'lucide-react';
import { AuthService } from '../services/auth';
import { UserSession } from '../types';
import { BusinessProfile, DEFAULT_BUSINESS } from '../types/business';

interface LoginModalProps {
  needsSetup: boolean;
  notice?: string;
  business?: BusinessProfile | null;
  onLoginSuccess: (session: UserSession) => void;
}

export const LoginModal: React.FC<LoginModalProps> = ({ needsSetup, notice, business: savedBusiness, onLoginSuccess }) => {
  const [username, setUsername] = useState('');
  const [name, setName] = useState('');
  const [setupToken, setSetupToken] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [failedLogo, setFailedLogo] = useState('');
  const businessName = savedBusiness?.name || DEFAULT_BUSINESS.name;
  const logo = savedBusiness?.logo || '/logo.png';

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (loading) return;
    setError('');
    setLoading(true);
    try {
      const session = needsSetup
        ? await AuthService.setup({ setupToken, username, name, password })
        : await AuthService.login(username, password);
      onLoginSuccess(session);
    } catch (err: any) {
      setError(err.message || 'Error de autenticación');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="flex min-h-dvh items-center justify-center p-4 pb-20"
      style={{ background: 'rgba(26, 26, 46, 0.85)', backdropFilter: 'blur(4px)' }}
    >
      <div
        className="w-full rounded-2xl shadow-xl overflow-hidden"
        style={{
          maxWidth: 380,
          background: 'var(--surface)',
          border: '1px solid var(--border)',
        }}
      >
        {/* Brand Header */}
        <div
          className="border-b p-4 text-center sm:p-6"
          style={{
            background: 'var(--sidebar-bg)',
            borderColor: 'rgba(255, 255, 255, 0.08)',
          }}
        >
          <div
            className="w-24 h-24 mx-auto mb-3 flex items-center justify-center rounded-2xl overflow-hidden p-1.5"
            style={{ background: '#0b0b0d', border: '1px solid rgba(255, 255, 255, 0.12)' }}
          >
            {failedLogo !== logo ? (
              <img
                src={logo}
                alt={'Logotipo de ' + businessName}
                className="h-full w-full object-contain"
                onError={() => setFailedLogo(logo)}
              />
            ) : (
              <span style={{ color: 'var(--accent)', fontWeight: 900, fontSize: 20 }}>{businessName.slice(0, 3).toUpperCase()}</span>
            )}
          </div>

          <h2 style={{ fontSize: 26, fontWeight: 900, color: '#ffffff', letterSpacing: '-0.02em' }}>
            {businessName}
          </h2>
          <p style={{ fontSize: 11, color: 'rgba(255, 255, 255, 0.55)', marginTop: 2 }}>
            {needsSetup ? 'Crea la cuenta administradora inicial' : 'Acceso privado al inventario'}
          </p>
        </div>

        {/* Login Form */}
        <form onSubmit={handleSubmit} className="space-y-4 p-4 sm:p-6">
          {notice && (
            <p role="status" className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-sm text-amber-950">
              {notice}
            </p>
          )}
          {error && (
            <div
              role="alert"
              className="p-3 rounded-lg text-xs flex items-center gap-2"
              style={{ background: '#fef2f2', border: '1px solid #fecaca', color: '#dc2626' }}
            >
              <AlertCircle size={14} className="shrink-0" />
              <span className="font-semibold">{error}</span>
            </div>
          )}

          {needsSetup && (
            <>
              <div>
                <label htmlFor="setup-name" style={{ display: 'block', fontSize: 11, fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 6 }}>
                  Nombre del administrador
                </label>
                <input id="setup-name" type="text" required maxLength={80} autoComplete="name" value={name} onChange={e => setName(e.target.value)} placeholder="Nombre completo" className="w-full px-3 py-2 text-sm rounded-lg" style={{ border: '1px solid var(--border)', background: 'var(--surface-2)', color: 'var(--text-primary)' }} />
              </div>
              <div>
                <label htmlFor="setup-token" style={{ display: 'block', fontSize: 11, fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 6 }}>
                  Token de configuración de Cloudflare
                </label>
                <input id="setup-token" type="password" required autoComplete="off" value={setupToken} onChange={e => setSetupToken(e.target.value)} className="w-full px-3 py-2 text-sm rounded-lg" style={{ border: '1px solid var(--border)', background: 'var(--surface-2)', color: 'var(--text-primary)' }} />
              </div>
            </>
          )}

          <div>
            <label
              htmlFor="login-username"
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
                Usuario
            </label>
            <div className="relative">
              <User
                size={15}
                className="absolute left-3.5 top-1/2 -translate-y-1/2"
                style={{ color: 'var(--text-muted)' }}
              />
              <input
                id="login-username"
                type="text"
                required
                autoComplete="username"
                value={username}
                onChange={e => setUsername(e.target.value)}
                placeholder="Ingresa tu usuario"
                className="w-full pl-10 pr-3 py-2 text-sm rounded-lg transition"
                style={{
                  border: '1px solid var(--border)',
                  background: 'var(--surface-2)',
                  color: 'var(--text-primary)',
                  outline: 'none',
                }}
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="login-password"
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
              Contraseña
            </label>
            <div className="relative">
              <KeyRound
                size={15}
                className="absolute left-3.5 top-1/2 -translate-y-1/2"
                style={{ color: 'var(--text-muted)' }}
              />
              <input
                id="login-password"
                type="password"
                required
                minLength={needsSetup ? 12 : undefined}
                autoComplete={needsSetup ? 'new-password' : 'current-password'}
                value={password}
                onChange={e => setPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full pl-10 pr-3 py-2 text-sm rounded-lg transition"
                style={{
                  border: '1px solid var(--border)',
                  background: 'var(--surface-2)',
                  color: 'var(--text-primary)',
                  outline: 'none',
                }}
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 rounded-lg text-sm font-semibold text-white transition-colors flex items-center justify-center gap-2 disabled:opacity-60"
            style={{ background: 'var(--accent)' }}
          >
            <Lock size={14} />
            {loading ? 'Verificando...' : needsSetup ? 'Crear administrador' : 'Iniciar sesión'}
          </button>

          <div
            className="pt-3 flex items-center justify-center gap-1.5 text-[11px]"
            style={{ borderTop: '1px solid var(--border)', color: 'var(--text-muted)' }}
          >
            <ShieldCheck size={13} />
            <span>{needsSetup ? 'La contraseña debe tener al menos 12 caracteres' : 'Solo personal autorizado de MYS'}</span>
          </div>
        </form>
      </div>
    </div>
  );
};
