import React, { useEffect, useState } from 'react';
import { ExternalLink, Eye, ImagePlus, Store, X } from 'lucide-react';
import { ApiError } from '../services/api';
import { businessForCatalog } from '../services/business';
import { compressImage } from '../services/images';
import { StorageService } from '../services/storage';
import { BusinessProfile, businessTextLimits, MAX_BUSINESS_LOGO_LENGTH, normalizeWhatsApp } from '../types/business';

const inputClass = 'min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-base font-normal text-slate-900 focus-visible:outline-2 focus-visible:outline-red-700 sm:text-sm';

export function BusinessView({ onSaved }: { onSaved?: (business: BusinessProfile) => void }) {
  const [business, setBusiness] = useState<BusinessProfile>();
  const [version, setVersion] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [preparingLogo, setPreparingLogo] = useState(false);
  const [logoOpen, setLogoOpen] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [reloadCount, setReloadCount] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    void StorageService.getBusiness(controller.signal).then(record => {
      if (controller.signal.aborted) return;
      setBusiness(businessForCatalog(record.business));
      setVersion(record.version);
    }).catch(cause => {
      if (!controller.signal.aborted) setError(cause instanceof Error ? cause.message : 'No se pudo cargar la información del negocio.');
    }).finally(() => {
      if (!controller.signal.aborted) setLoading(false);
    });
    return () => controller.abort();
  }, [reloadCount]);

  function update<K extends keyof BusinessProfile>(field: K, value: BusinessProfile[K]) {
    setBusiness(current => current ? { ...current, [field]: value } : current);
    setNotice('');
  }

  const prepareLogo = async (file: File) => {
    setError('');
    if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 10_000_000) {
      setError('Elige un logo JPG, PNG o WebP de hasta 10 MB.');
      return;
    }
    setPreparingLogo(true);
    try {
      const logo = await compressImage(file, 'image/webp');
      if (logo.length > MAX_BUSINESS_LOGO_LENGTH) throw new Error('El logo supera el tamaño permitido. Prueba con una imagen más ligera.');
      update('logo', logo);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'No se pudo preparar el logo.');
    } finally {
      setPreparingLogo(false);
    }
  };

  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!business || saving || preparingLogo) return;
    setError('');
    setNotice('');
    const whatsapp = normalizeWhatsApp(business.whatsapp);
    if (whatsapp === null) {
      setError('Escribe el WhatsApp con código de país, por ejemplo +51 seguido de tu número.');
      return;
    }
    setSaving(true);
    try {
      const saved = await StorageService.saveBusiness({ ...business, whatsapp }, version);
      const savedProfile = businessForCatalog(saved.business);
      setBusiness(savedProfile);
      onSaved?.(savedProfile);
      setVersion(saved.version);
      setNotice('Información guardada. El catálogo se actualizará en unos segundos.');
    } catch (cause) {
      setError(cause instanceof ApiError ? cause.message : 'No se pudo guardar la información del negocio.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="mx-auto max-w-3xl space-y-4">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Store size={22} aria-hidden="true" className="shrink-0 text-red-700" />
          <h1 className="text-xl font-bold text-slate-900 sm:text-2xl">Información del negocio</h1>
        </div>
        <a href="/catalogo" target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 text-sm font-semibold text-slate-800">
          Ver catálogo <ExternalLink size={14} aria-hidden="true" />
        </a>
      </header>
      {loading && <p role="status" className="text-sm text-slate-600">Cargando información del negocio…</p>}
      {error && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 p-3 text-sm text-red-800">{error}</p>}
      {notice && <p role="status" className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-900">{notice}</p>}
      {!loading && !business && (
        <button className="min-h-11 rounded-lg bg-slate-900 px-4 text-sm font-semibold text-white" type="button" onClick={() => { setError(''); setLoading(true); setReloadCount(count => count + 1); }}>
          Reintentar
        </button>
      )}
      {business && (
        <form onSubmit={save} className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:p-6">
          <p className="mb-4 text-sm text-slate-600">Todos los campos de esta sección son públicos y se muestran en el catálogo de clientes.</p>
          <fieldset disabled={saving} className="grid min-w-0 gap-4 sm:grid-cols-2">
            <label className="grid gap-1 text-sm font-semibold text-slate-800">
              Nombre del negocio
              <input className={inputClass} required maxLength={businessTextLimits.name} value={business.name} onChange={event => update('name', event.target.value)} />
            </label>
            <label className="grid gap-1 text-sm font-semibold text-slate-800">
              WhatsApp de ventas
              <input className={inputClass} type="tel" autoComplete="tel" placeholder="+51 9XX XXX XXX" maxLength={40} value={business.whatsapp} aria-describedby="business-whatsapp-help" onChange={event => update('whatsapp', event.target.value)} />
              <span id="business-whatsapp-help" className="text-xs font-normal text-slate-600">Incluye el código de país. Puedes dejarlo vacío para ocultar los botones de WhatsApp.</span>
            </label>
            <label className="grid gap-1 text-sm font-semibold text-slate-800 sm:col-span-2">
              Título del catálogo
              <input className={inputClass} required maxLength={businessTextLimits.catalogTitle} value={business.catalogTitle} onChange={event => update('catalogTitle', event.target.value)} />
            </label>
            <label className="grid gap-1 text-sm font-semibold text-slate-800 sm:col-span-2">
              Descripción
              <textarea className={inputClass} rows={3} maxLength={businessTextLimits.description} value={business.description} onChange={event => update('description', event.target.value)} />
            </label>
            <label className="grid gap-1 text-sm font-semibold text-slate-800">
              Dirección pública
              <input className={inputClass} maxLength={businessTextLimits.address} value={business.address} onChange={event => update('address', event.target.value)} />
            </label>
            <label className="grid gap-1 text-sm font-semibold text-slate-800">
              Horario de atención
              <input className={inputClass} maxLength={businessTextLimits.hours} value={business.hours} onChange={event => update('hours', event.target.value)} />
            </label>
            <div className="flex flex-wrap items-center gap-4 rounded-xl border border-slate-200 p-4 sm:col-span-2">
              {business.logo ? (
                <button type="button" onClick={() => setLogoOpen(true)} aria-label="Ver logo del negocio en grande" className="grid size-24 shrink-0 place-items-center overflow-hidden rounded-xl border border-slate-200 bg-slate-950 shadow-sm sm:size-28">
                  <img src={business.logo} alt="" className="size-full object-contain" />
                </button>
              ) : <ImagePlus size={36} aria-hidden="true" className="text-slate-600" />}
              <label className="grid min-w-0 flex-1 gap-1 text-sm font-semibold text-slate-800">
                Logo del negocio
                <span className="text-xs font-normal text-slate-600">Elige una imagen JPG, PNG o WebP de hasta 10 MB.</span>
                <input type="file" accept="image/jpeg,image/png,image/webp" disabled={preparingLogo} className="w-full text-xs font-normal file:mr-2 file:min-h-10 file:rounded-lg file:border-0 file:bg-slate-100 file:px-3 file:font-semibold file:text-slate-800" onChange={event => {
                  const file = event.currentTarget.files?.[0];
                  event.currentTarget.value = '';
                  if (file) void prepareLogo(file);
                }} />
              </label>
              {business.logo && <button type="button" onClick={() => setLogoOpen(true)} className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-slate-200 px-3 text-sm font-semibold text-slate-800"><Eye size={16} aria-hidden="true" />Ver en grande</button>}
              {business.logo && <button type="button" disabled={preparingLogo} className="min-h-11 rounded-lg px-3 text-sm font-semibold text-red-700" onClick={() => update('logo', '')}>Quitar logo</button>}
            </div>
          </fieldset>
          <button type="submit" disabled={saving || preparingLogo} className="mt-5 min-h-11 w-full rounded-lg bg-red-700 px-4 text-sm font-semibold text-white disabled:opacity-60 sm:w-auto">
            {saving ? 'Guardando…' : preparingLogo ? 'Preparando logo…' : 'Guardar cambios'}
          </button>
        </form>
      )}
      {logoOpen && business?.logo && (
        <div className="fixed inset-0 z-[100] grid place-items-center bg-black/85 p-4" role="dialog" aria-modal="true" aria-label="Vista grande del logo" onClick={() => setLogoOpen(false)}>
          <button type="button" autoFocus onClick={() => setLogoOpen(false)} aria-label="Cerrar logo" className="absolute right-4 top-4 grid size-12 place-items-center rounded-full bg-white text-slate-900 shadow-lg"><X size={22} aria-hidden="true" /></button>
          <img src={business.logo} alt={'Logo de ' + business.name} onClick={event => event.stopPropagation()} className="max-h-[88dvh] max-w-[94vw] rounded-xl object-contain shadow-2xl" />
          <p className="absolute bottom-5 left-4 right-4 text-center text-lg font-bold text-white">{business.name}</p>
        </div>
      )}
    </section>
  );
}
