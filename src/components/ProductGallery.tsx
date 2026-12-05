import React, { useEffect, useId, useRef } from 'react';
import { ChevronLeft, ChevronRight, ImageOff, X } from 'lucide-react';

interface GalleryProps {
  photos: string[];
  name: string;
  index: number;
  onSelect: (index: number) => void;
  compact?: boolean;
}

export function ProductGallery({ photos, name, index, onSelect, compact }: GalleryProps) {
  const touch = useRef<{ x: number; y: number }>();
  const current = Math.min(index, Math.max(0, photos.length - 1));
  const change = (direction: number) => onSelect((current + direction + photos.length) % photos.length);
  const showControls = photos.length > 1;
  const navButton = 'absolute top-1/2 z-10 grid size-10 -translate-y-1/2 place-items-center rounded-full border border-slate-200 bg-white text-slate-900 shadow-sm hover:bg-slate-50';

  return (
    <div className="min-w-0">
      <div
        className={`relative grid touch-pan-y place-items-center overflow-hidden rounded-2xl ${compact ? 'h-56 bg-slate-100 sm:h-60' : 'h-[min(68dvh,54rem)] min-h-56 bg-slate-100 sm:min-h-80'}`}
        onKeyDown={event => {
          if (!showControls || !['ArrowLeft', 'ArrowRight'].includes(event.key)) return;
          event.preventDefault();
          change(event.key === 'ArrowLeft' ? -1 : 1);
        }}
        onTouchStart={event => {
          const point = event.touches[0];
          if (point) touch.current = { x: point.clientX, y: point.clientY };
        }}
        onTouchEnd={event => {
          const start = touch.current;
          const end = event.changedTouches[0];
          touch.current = undefined;
          if (!showControls || !start || !end) return;
          const delta = end.clientX - start.x;
          if (Math.abs(delta) > 40 && Math.abs(delta) > Math.abs(end.clientY - start.y)) change(delta < 0 ? 1 : -1);
        }}
        onTouchCancel={() => { touch.current = undefined; }}
      >
        {photos[current] ? (
          <img src={photos[current]} alt={`${name}, foto ${current + 1}`} draggable={false} className="h-full w-full object-contain" />
        ) : <ImageOff size={34} className="text-slate-400" aria-label="Sin fotos" />}
        {showControls && <>
          <button type="button" aria-label="Foto anterior" onClick={() => change(-1)} className={`${navButton} left-2`}><ChevronLeft size={19} /></button>
          <button type="button" aria-label="Foto siguiente" onClick={() => change(1)} className={`${navButton} right-2`}><ChevronRight size={19} /></button>
          <span aria-live="polite" className="absolute bottom-2 left-1/2 -translate-x-1/2 whitespace-nowrap rounded-full bg-slate-950/85 px-2.5 py-1 text-xs font-semibold text-white">Foto {current + 1} de {photos.length}</span>
        </>}
      </div>
      {showControls && (
        <div className="mt-2 flex flex-wrap justify-center gap-1.5" aria-label="Miniaturas">
          {photos.map((photo, position) => (
            <button key={position} type="button" aria-label={`Ver foto ${position + 1}`} aria-pressed={position === current} onClick={() => onSelect(position)} className={`size-11 overflow-hidden rounded-lg border-2 bg-slate-100 ${position === current ? 'border-[#ac3029]' : 'border-transparent'}`}>
              <img src={photo} alt="" className="size-full bg-slate-100 object-contain" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

export function ProductPhotoDialog({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  const dialog = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  useEffect(() => {
    const element = dialog.current;
    if (element && !element.open) element.showModal();
  }, []);

  return (
    <dialog ref={dialog} aria-labelledby={titleId} onClose={onClose} onClick={event => {
      if (event.target === event.currentTarget) {
        const bounds = event.currentTarget.getBoundingClientRect();
        if (event.clientX < bounds.left || event.clientX > bounds.right || event.clientY < bounds.top || event.clientY > bounds.bottom) event.currentTarget.close();
      }
    }} className="fixed inset-0 m-auto max-h-[calc(100dvh-1rem)] w-[calc(100%-1rem)] max-w-7xl overflow-y-auto rounded-3xl bg-white p-0 text-slate-900 shadow-2xl backdrop:bg-slate-950/80 sm:max-h-[calc(100dvh-2rem)] sm:w-[calc(100%-2rem)]">
      <div className="flex items-center gap-3 border-b border-slate-100 px-4 py-3 sm:px-6">
        <h2 id={titleId} className="min-w-0 flex-1 break-words text-base font-bold sm:text-lg">{title}</h2>
        <button autoFocus type="button" aria-label="Cerrar detalle" onClick={() => dialog.current?.close()} className="grid size-11 shrink-0 place-items-center rounded-full bg-slate-100 text-slate-800 hover:bg-slate-200"><X size={19} /></button>
      </div>
      {children}
    </dialog>
  );
}
