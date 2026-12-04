import React, { useEffect, useState } from 'react';
import { UserCog, UserPlus, Shield, ShieldCheck, UserX } from 'lucide-react';
import { UserRecord } from '../types';
import { StorageService } from '../services/storage';

export const UsersView: React.FC<{ currentUsername: string }> = ({ currentUsername }) => {
  const [users, setUsers] = useState<UserRecord[]>([]);
  const [name, setName] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [role, setRole] = useState<'admin' | 'cajero'>('cajero');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);

  const refresh = async () => setUsers(await StorageService.getUsers());
  useEffect(() => { refresh().catch(() => setError('No se pudo cargar la lista de usuarios.')); }, []);

  const create = async (event: React.FormEvent) => {
    event.preventDefault();
    setSaving(true);
    setError('');
    try {
      await StorageService.createUser({ username, name, password, role });
      setName(''); setUsername(''); setPassword(''); setRole('cajero');
      await refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'No se pudo crear el usuario.');
    } finally {
      setSaving(false);
    }
  };

  const toggleUser = async (user: UserRecord) => {
    setError('');
    try {
      await StorageService.setUserActive(user.id, !user.active);
      await refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'No se pudo actualizar el usuario.');
    }
  };

  return (
    <section className="max-w-5xl mx-auto space-y-5">
      <header className="flex items-center gap-3">
        <span className="p-2 rounded-lg" style={{ color: 'var(--accent)', background: 'var(--surface-3)' }}><UserCog size={20} /></span>
        <div>
          <h1 className="text-lg font-bold" style={{ color: 'var(--text-primary)' }}>Usuarios y permisos</h1>
          <p className="text-xs" style={{ color: 'var(--text-muted)' }}>Solo el administrador puede gestionar cuentas.</p>
        </div>
      </header>

      <form onSubmit={create} className="rounded-xl p-5 space-y-4" style={{ background: 'var(--surface)', border: '1px solid var(--border)' }}>
        <h2 className="text-sm font-bold flex items-center gap-2" style={{ color: 'var(--text-primary)' }}><UserPlus size={16} /> Crear cuenta</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          <label className="text-xs font-semibold space-y-1" style={{ color: 'var(--text-secondary)' }}>
            Nombre
            <input required minLength={2} maxLength={80} value={name} onChange={e => setName(e.target.value)} className="w-full rounded-lg px-3 py-2 font-normal" style={{ border: '1px solid var(--border)', background: 'var(--surface-2)' }} />
          </label>
          <label className="text-xs font-semibold space-y-1" style={{ color: 'var(--text-secondary)' }}>
            Usuario
            <input required minLength={3} maxLength={32} pattern="[A-Za-z0-9._-]+" autoComplete="username" value={username} onChange={e => setUsername(e.target.value)} className="w-full rounded-lg px-3 py-2 font-normal" style={{ border: '1px solid var(--border)', background: 'var(--surface-2)' }} />
          </label>
          <label className="text-xs font-semibold space-y-1" style={{ color: 'var(--text-secondary)' }}>
            Contraseña inicial (mínimo 12 caracteres)
            <input required minLength={12} maxLength={128} type="password" autoComplete="new-password" value={password} onChange={e => setPassword(e.target.value)} className="w-full rounded-lg px-3 py-2 font-normal" style={{ border: '1px solid var(--border)', background: 'var(--surface-2)' }} />
          </label>
          <label className="text-xs font-semibold space-y-1" style={{ color: 'var(--text-secondary)' }}>
            Rol
            <select value={role} onChange={e => setRole(e.target.value as 'admin' | 'cajero')} className="w-full rounded-lg px-3 py-2 font-normal" style={{ border: '1px solid var(--border)', background: 'var(--surface-2)' }}>
              <option value="cajero">Cajero (solo salidas)</option>
              <option value="admin">Administrador</option>
            </select>
          </label>
        </div>
        <button disabled={saving} className="rounded-lg px-4 py-2 text-xs font-bold text-white disabled:opacity-60" style={{ background: 'var(--accent)' }}>
          {saving ? 'Guardando…' : 'Crear usuario'}
        </button>
      </form>

      {error && <p role="alert" className="rounded-lg px-3 py-2 text-sm text-red-700 bg-red-50">{error}</p>}

      <div className="rounded-xl overflow-hidden" style={{ background: 'var(--surface)', border: '1px solid var(--border)' }}>
        <div className="px-5 py-4 border-b" style={{ borderColor: 'var(--border)' }}>
          <h2 className="text-sm font-bold" style={{ color: 'var(--text-primary)' }}>Cuentas registradas</h2>
        </div>
        <div className="divide-y" style={{ borderColor: 'var(--border)' }}>
          {users.map(user => (
            <div key={user.id} className="px-5 py-3 flex items-center gap-3">
              <span className="p-2 rounded-full" style={{ background: 'var(--surface-3)', color: 'var(--text-secondary)' }}>
                {user.role === 'admin' ? <ShieldCheck size={16} /> : <Shield size={16} />}
              </span>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold truncate" style={{ color: 'var(--text-primary)' }}>{user.name}</p>
                <p className="text-xs" style={{ color: 'var(--text-muted)' }}>@{user.username} · {user.role === 'admin' ? 'Administrador' : 'Cajero'}</p>
              </div>
              <span className="text-[10px] font-bold uppercase" style={{ color: user.active ? '#15803d' : '#b91c1c' }}>{user.active ? 'Activo' : 'Desactivado'}</span>
              {user.username !== currentUsername && (
                <button onClick={() => toggleUser(user)} className="p-2 rounded-lg text-xs" title={user.active ? 'Desactivar usuario' : 'Activar usuario'} style={{ color: 'var(--text-muted)', background: 'var(--surface-2)' }}>
                  <UserX size={15} />
                </button>
              )}
            </div>
          ))}
          {users.length === 0 && <p className="px-5 py-8 text-sm text-center" style={{ color: 'var(--text-muted)' }}>No hay usuarios disponibles.</p>}
        </div>
      </div>
    </section>
  );
};
