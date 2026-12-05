import React, { useState } from 'react';
import { Download, Upload, X } from 'lucide-react';
import { Product } from '../types';
import { importLimit } from '../types/inventory';
import { ImportIssue, ImportRow, readInventoryExcel, saveInventoryExcel } from '../services/inventoryExcel';
import { StorageService } from '../services/storage';

export function InventoryExcel({ products, onImported }: { products: Product[]; onImported: () => void }) {
  const [visible, setVisible] = useState(false);
  const [busy, setBusy] = useState(false);
  const [rows, setRows] = useState<ImportRow[]>([]);
  const [issues, setIssues] = useState<ImportIssue[]>([]);
  const [message, setMessage] = useState('');
  const [failed, setFailed] = useState(false);
  const run = async (action: () => Promise<void>) => {
    setBusy(true);
    setMessage('');
    setFailed(false);
    try { await action(); }
    catch (cause) {
      setFailed(true);
      setMessage(cause instanceof Error ? cause.message : 'No se pudo completar la operación.');
    } finally { setBusy(false); }
  };
  const choose = (file: File) => run(async () => {
    setRows([]);
    setIssues([]);
    const result = await readInventoryExcel(file);
    const preview = result.rows.length ? await StorageService.importProducts(result.rows, true) : { issues: [] };
    setRows(result.rows);
    setIssues([...result.issues, ...preview.issues].sort((a, b) => a.row - b.row));
  });
  const confirm = () => run(async () => {
    const result = await StorageService.importProducts(rows, false);
    setIssues(result.issues);
    if (result.imported) {
      setRows([]);
      setMessage(`${result.imported} producto(s) importado(s).`);
      onImported();
    }
  });
  const button = 'inline-flex min-h-11 items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-slate-200 bg-white px-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-50 sm:gap-2 sm:px-3 sm:text-sm';
  return (
    <>
      <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
        <button className={button} disabled={busy} onClick={() => { void run(() => saveInventoryExcel(products)); }}><Download size={15} className="shrink-0" /> Descargar Excel</button>
        <button className={button} disabled={busy} onClick={() => { setRows([]); setIssues([]); setMessage(''); setVisible(true); }}><Upload size={15} className="shrink-0" /> Importar Excel</button>
      </div>
      {message && !visible && <p role={failed ? 'alert' : 'status'} className="text-xs text-slate-700">{message}</p>}
      {visible && (
        <div className="fixed inset-0 z-50 grid place-items-center bg-slate-950/60 p-4">
          <section role="dialog" aria-modal="true" aria-labelledby="inventory-import-title" className="max-h-[calc(100dvh-2rem)] w-full max-w-2xl overflow-auto rounded-xl bg-white p-4 shadow-xl sm:p-5">
            <div className="flex items-center justify-between gap-4">
              <h2 id="inventory-import-title" className="font-bold text-slate-900">Importar inventario desde Excel</h2>
              <button type="button" aria-label="Cerrar importación" disabled={busy} onClick={() => setVisible(false)}><X size={20} /></button>
            </div>
            <p className="mt-2 text-sm text-slate-600">Carga hasta {importLimit} productos nuevos por archivo. Copia los códigos como texto y separa las etiquetas con punto y coma.</p>
            <div className="my-4 flex flex-wrap items-center gap-3">
              <button className={button} disabled={busy} onClick={() => { void run(() => saveInventoryExcel()); }}><Download size={15} /> Descargar plantilla</button>
              <input type="file" accept=".xlsx" aria-label="Archivo Excel de inventario" className="max-w-full text-sm" disabled={busy} onChange={event => {
                const file = event.target.files?.[0];
                event.target.value = '';
                if (file) void choose(file);
              }} />
            </div>
            {busy && <p role="status" className="text-sm text-slate-600">Procesando Excel…</p>}
            {message && <p role={failed ? 'alert' : 'status'} className={failed ? 'text-sm text-red-700' : 'text-sm text-emerald-800'}>{message}</p>}
            {issues.length > 0 && <ul role="alert" className="mb-4 space-y-1 rounded-lg bg-red-50 p-3 text-xs text-red-800">
              {issues.map((issue, index) => <li key={index}>Fila {issue.row} · {issue.message}</li>)}
            </ul>}
            {rows.length > 0 && (
              <>
                <table className="my-4 w-full text-left text-xs text-slate-800">
                  <thead><tr className="border-b"><th>Fila</th><th>Código / SKU</th><th>Producto</th><th>Stock</th></tr></thead>
                  <tbody>{rows.map(row => <tr className="border-b" key={row.row}><td className="py-2">{row.row}</td><td>{row.code}</td><td>{row.name}</td><td>{row.stock}</td></tr>)}</tbody>
                </table>
                <button type="button" className="rounded-lg bg-red-700 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50" disabled={busy || issues.length > 0} onClick={() => { void confirm(); }}>
                  Confirmar importación
                </button>
              </>
            )}
          </section>
        </div>
      )}
    </>
  );
}
