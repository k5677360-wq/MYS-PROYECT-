import React, { useEffect, useState } from 'react';
import { KeyRound, UserCog, UserPlus, Shield, ShieldCheck, UserX } from 'lucide-react';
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
  const [passwordUser, setPasswordUser] = useState<UserRecord | null>(null);
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPasswords, setShowPasswords] = useState(false);
  const [passwordError, setPasswordError] = useState('');
  const [passwordSaving, setPasswordSaving] = useState(false);
  const [notice, setNotice] = useState('');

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

  const openPassword = (user: UserRecord) => {
    setPasswordUser(user);
    setNewPassword('');
    setConfirmPassword('');
    setShowPasswords(false);
    setPasswordError('');
    setNotice('');
  };

  const changePassword = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!passwordUser || passwordSaving) return;
    if (newPassword.length < 12 || newPassword.length > 128) {
      setPasswordError('Escribe una contraseña de entre 12 y 128 caracteres.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setPasswordError('Las contraseñas no coinciden.');
      return;
    }
    setPasswordSaving(true);
    setPasswordError('');
    try {
      await StorageService.changeUserPassword(passwordUser.id, newPassword);
      setNotice(`Contraseña actualizada para @${passwordUser.username}.`);
      setPasswordUser(null);
      setNewPassword('');
      setConfirmPassword('');
    } catch (cause) {
      setPasswordError(cause instanceof Error ? cause.message : 'No se pudo cambiar la contraseña.');
    } finally {
      setPasswordSaving(false);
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

      <details className="rounded-xl border border-slate-200 bg-white">
        <summary className="min-h-11 cursor-pointer rounded-xl px-4 py-3 text-sm font-semibold text-slate-900">
          <UserPlus size={16} aria-hidden="true" className="mx-1.5 inline-block" /> Crear cuenta
        </summary>
        <form onSubmit={create} className="space-y-4 border-t border-slate-200 p-4 sm:p-5">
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
                <option value="cajero">Cajero (solo ventas)</option>
                <option value="admin">Administrador</option>
              </select>
            </label>
          </div>
          <button disabled={saving} className="rounded-lg px-4 py-2 text-xs font-bold text-white disabled:opacity-60" style={{ background: 'var(--accent)' }}>
            {saving ? 'Guardando…' : 'Crear usuario'}
          </button>
        </form>
      </details>

      {error && <p role="alert" className="rounded-lg px-3 py-2 text-sm text-red-700 bg-red-50">{error}</p>}
      {notice && <p role="status" className="rounded-lg bg-emerald-50 px-3 py-2 text-sm text-emerald-800">{notice}</p>}

      <div className="rounded-xl overflow-hidden" style={{ background: 'var(--surface)', border: '1px solid var(--border)' }}>
        <div className="px-5 py-4 border-b" style={{ borderColor: 'var(--border)' }}>
          <h2 className="text-sm font-bold" style={{ color: 'var(--text-primary)' }}>Cuentas registradas</h2>
        </div>
        <div className="divide-y" style={{ borderColor: 'var(--border)' }}>
          {users.map(user => (
            <div key={user.id} className="flex flex-wrap items-center gap-x-3 gap-y-2 px-4 py-3 sm:px-5">
              <span className="p-2 rounded-full" style={{ background: 'var(--surface-3)', color: 'var(--text-secondary)' }}>
                {user.role === 'admin' ? <ShieldCheck size={16} /> : <Shield size={16} />}
              </span>
              <div className="min-w-24 flex-1">
                <p className="text-sm font-semibold truncate" style={{ color: 'var(--text-primary)' }}>{user.name}</p>
                <p className="break-words text-xs text-slate-600">@{user.username} · {user.role === 'admin' ? 'Administrador' : 'Cajero'}{user.username === currentUsername ? ' · Tu cuenta' : ''}</p>
              </div>
              <span className="text-[10px] font-bold uppercase" style={{ color: user.active ? '#15803d' : '#b91c1c' }}>{user.active ? 'Activo' : 'Desactivado'}</span>
              <div className="flex w-full items-center gap-2 sm:w-auto">
                <button type="button" onClick={() => openPassword(user)} aria-label={`Cambiar contraseña de ${user.username}`} className="inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-lg bg-slate-100 px-3 text-sm font-semibold text-slate-800 hover:bg-slate-200">
                  <KeyRound size={15} aria-hidden="true" />
                  Cambiar contraseña
                </button>
                {user.username !== currentUsername && (
                  <button type="button" onClick={() => toggleUser(user)} className="grid size-11 place-items-center rounded-lg bg-slate-100 text-slate-700" title={user.active ? 'Desactivar usuario' : 'Activar usuario'}>
                    <UserX size={15} />
                  </button>
                )}
              </div>
            </div>
          ))}
          {users.length === 0 && <p className="px-5 py-8 text-sm text-center" style={{ color: 'var(--text-muted)' }}>No hay usuarios disponibles.</p>}
        </div>
      </div>
      {passwordUser && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-black/50 p-4">
          <section role="dialog" aria-modal="true" aria-labelledby="change-password-title" className="max-h-[calc(100dvh-2rem)] w-full max-w-sm overflow-y-auto rounded-xl bg-white p-4 shadow-xl sm:p-5">
            <h2 id="change-password-title" className="font-bold text-slate-900">Cambiar contraseña</h2>
            <p className="mt-1 text-sm text-slate-600">@{passwordUser.username} · Mínimo 12 caracteres</p>
            <form onSubmit={changePassword} noValidate className="mt-4 space-y-3">
              <label className="block space-y-1 text-xs font-semibold text-slate-700">
                Nueva contraseña
                <input required minLength={12} maxLength={128} autoComplete="new-password" type={showPasswords ? 'text' : 'password'} value={newPassword} disabled={passwordSaving} onChange={event => setNewPassword(event.target.value)} className="block min-h-11 w-full rounded-lg border border-slate-300 px-3 text-base font-normal" />
              </label>
              <label className="block space-y-1 text-xs font-semibold text-slate-700">
                Confirmar contraseña
                <input required minLength={12} maxLength={128} autoComplete="new-password" type={showPasswords ? 'text' : 'password'} value={confirmPassword} disabled={passwordSaving} onChange={event => setConfirmPassword(event.target.value)} className="block min-h-11 w-full rounded-lg border border-slate-300 px-3 text-base font-normal" />
              </label>
              <label className="flex min-h-10 items-center gap-2 text-sm text-slate-700">
                <input type="checkbox" checked={showPasswords} onChange={event => setShowPasswords(event.target.checked)} /> Mostrar contraseñas
              </label>
              {passwordError && <p role="alert" className="text-sm text-red-700">{passwordError}</p>}
              <div className="flex justify-end gap-2 pt-2">
                <button type="button" disabled={passwordSaving} onClick={() => setPasswordUser(null)} className="min-h-11 rounded-lg px-2 text-sm text-slate-700">Cancelar</button>
                <button type="submit" disabled={passwordSaving} className="min-h-11 rounded-lg bg-red-700 px-3 text-sm font-semibold text-white disabled:opacity-60">
                  {passwordSaving ? 'Guardando…' : 'Guardar contraseña'}
                </button>
              </div>
            </form>
          </section>
        </div>
      )}
    </section>
  );
};
