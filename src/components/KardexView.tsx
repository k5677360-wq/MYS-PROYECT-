import React, { useState, useMemo } from 'react';
import { 
  History, 
  Search, 
  Download, 
  ArrowDownLeft, 
  ArrowUpRight, 
  RotateCcw, 
  AlertOctagon,
  Plus
} from 'lucide-react';
import { Movement, MovementType } from '../types';

interface KardexViewProps {
  movements: Movement[];
  onNewMovementClick: () => void;
}

export const KardexView: React.FC<KardexViewProps> = ({
  movements,
  onNewMovementClick,
}) => {
  const [searchTerm, setSearchTerm] = useState('');
  const [filterType, setFilterType] = useState<string>('all');
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState('');

  const filteredMovements = useMemo(() => {
    return movements.filter(m => {
      const query = searchTerm.toLowerCase();
      const matchesSearch = 
        m.productName.toLowerCase().includes(query) ||
        m.productCode.toLowerCase().includes(query) ||
        m.reason.toLowerCase().includes(query) ||
        m.user.toLowerCase().includes(query);
      
      const matchesType = filterType === 'all' || m.type === filterType;
      return matchesSearch && matchesType;
    });
  }, [movements, searchTerm, filterType]);

  const handleExportToExcel = async () => {
    const headers = [
      'Fecha', 'Hora', 'Movimiento', 'Código / SKU', 'Producto',
      'Cantidad', 'Stock anterior', 'Stock final', 'Motivo', 'Usuario',
    ];
    const labels: Record<MovementType, string> = { ENTRADA: 'Entrada', SALIDA: 'Salida', AJUSTE: 'Ajuste', MERMA: 'Merma' };
    const rows = filteredMovements.map(m => {
      const d = new Date(m.date);
      const date = new Date(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()));
      const time = (d.getHours() * 3600 + d.getMinutes() * 60 + d.getSeconds()) / 86400;
      return [
        { value: date, format: 'dd/mm/yyyy' }, { value: time, format: 'hh:mm:ss' }, labels[m.type],
        m.productCode, m.productName, m.quantity, m.previousStock, m.newStock, m.reason, m.user,
      ];
    });
    setExportError('');
    setExporting(true);
    try {
      const { default: writeExcelFile } = await import('write-excel-file/browser');
      await writeExcelFile([
        headers.map(value => ({ value, fontWeight: 'bold', color: '#FFFFFF', backgroundColor: '#26354A' })),
        ...rows,
      ], {
        sheet: 'Kardex',
        stickyRowsCount: 1,
        columns: [14, 15, 16, 22, 44, 13, 17, 15, 42, 22].map(width => ({ width })),
      }).toFile(`Kardex_MYS_${new Date().toISOString().slice(0, 10)}.xlsx`);
    } catch {
      setExportError('No se pudo descargar el Excel. Vuelve a intentarlo.');
    } finally {
      setExporting(false);
    }
  };

  const getBadgeForType = (type: MovementType) => {
    switch (type) {
      case 'ENTRADA':
        return (
          <span
            className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold"
            style={{ background: '#ecfdf5', color: '#047857' }}
          >
            <ArrowDownLeft size={12} />
            Entrada
          </span>
        );
      case 'SALIDA':
        return (
          <span
            className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold"
            style={{ background: '#eff6ff', color: '#1d4ed8' }}
          >
            <ArrowUpRight size={12} />
            Salida
          </span>
        );
      case 'AJUSTE':
        return (
          <span
            className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold"
            style={{ background: '#fffbeb', color: '#b45309' }}
          >
            <RotateCcw size={12} />
            Ajuste
          </span>
        );
      case 'MERMA':
        return (
          <span
            className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-xs font-semibold"
            style={{ background: '#fef2f2', color: '#b91c1c' }}
          >
            <AlertOctagon size={12} />
            Merma
          </span>
        );
      default:
        return null;
    }
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 style={{ fontSize: 20, fontWeight: 700, color: 'var(--text-primary)' }}>
            Historial de Kardex
          </h1>
          <p style={{ fontSize: 13, color: 'var(--text-secondary)', marginTop: 2 }}>
            Registro de auditoría de entradas, salidas y ajustes de stock
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={handleExportToExcel}
            disabled={exporting}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-sm font-semibold transition"
            style={{
              background: 'var(--surface)',
              border: '1px solid var(--border)',
              color: 'var(--text-secondary)',
            }}
          >
            <Download size={14} />
            {exporting ? 'Preparando Excel…' : 'Descargar Excel'}
          </button>
          <button
            onClick={onNewMovementClick}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-semibold text-white transition"
            style={{ background: 'var(--accent)' }}
          >
            <Plus size={15} />
            Registrar Movimiento
          </button>
        </div>
      </div>
      {exportError && <p role="alert" className="text-sm text-red-700">{exportError}</p>}

      {/* Filters bar */}
      <div
        className="flex flex-col items-stretch gap-3 rounded-xl p-3 sm:flex-row sm:items-center sm:p-4"
        style={{ background: 'var(--surface)', border: '1px solid var(--border)' }}
      >
        <div className="relative flex-1 min-w-0">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2" style={{ color: 'var(--text-muted)' }} />
          <input
            type="text"
            value={searchTerm}
            onChange={e => setSearchTerm(e.target.value)}
            placeholder="Buscar por producto, SKU, motivo o usuario..."
            className="w-full pl-9 pr-3 py-2 rounded-lg text-sm transition"
            style={{
              border: '1px solid var(--border)',
              background: 'var(--surface-2)',
              color: 'var(--text-primary)',
              outline: 'none',
            }}
          />
        </div>

        <select
          value={filterType}
          onChange={e => setFilterType(e.target.value)}
          className="rounded-lg px-3 py-2 text-sm transition cursor-pointer"
          style={{
            border: '1px solid var(--border)',
            background: 'var(--surface-2)',
            color: 'var(--text-secondary)',
            outline: 'none',
            minWidth: 160,
          }}
        >
          <option value="all">Todos los movimientos</option>
          <option value="ENTRADA">Solo Entradas</option>
          <option value="SALIDA">Solo Salidas</option>
          <option value="AJUSTE">Solo Ajustes</option>
          <option value="MERMA">Solo Mermas / Bajas</option>
        </select>
      </div>

      {/* Movements Table */}
      <div
        className="rounded-xl overflow-hidden"
        style={{ background: 'var(--surface)', border: '1px solid var(--border)' }}
      >
        <div className="overflow-x-auto">
          <table className="w-full text-left">
            <thead>
              <tr style={{ background: 'var(--surface-2)' }}>
                {['Fecha / Hora', 'Tipo', 'SKU', 'Producto', 'Cantidad', 'Saldo', 'Motivo / Detalle', 'Usuario'].map(h => (
                  <th
                    key={h}
                    className="px-4 py-3"
                    style={{
                      fontSize: 10,
                      fontWeight: 700,
                      color: 'var(--text-muted)',
                      textTransform: 'uppercase',
                      letterSpacing: '0.05em',
                      whiteSpace: 'nowrap',
                    }}
                  >
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {filteredMovements.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-12 text-center">
                    <History size={32} style={{ color: 'var(--text-muted)', margin: '0 auto 8px' }} />
                    <p style={{ fontSize: 13, color: 'var(--text-secondary)', fontWeight: 600 }}>
                      No se encontraron movimientos
                    </p>
                    <p style={{ fontSize: 11, color: 'var(--text-muted)', marginTop: 2 }}>
                      Ajusta los términos de búsqueda o filtros.
                    </p>
                  </td>
                </tr>
              ) : (
                filteredMovements.map((m, i) => {
                  const d = new Date(m.date);
                  return (
                    <tr
                      key={m.id}
                      style={{ borderTop: i > 0 ? '1px solid var(--border)' : undefined }}
                      onMouseEnter={e => (e.currentTarget.style.background = 'var(--surface-2)')}
                      onMouseLeave={e => (e.currentTarget.style.background = '')}
                    >
                      <td className="px-4 py-3 whitespace-nowrap">
                        <span style={{ fontSize: 11, fontWeight: 600, color: 'var(--text-primary)', display: 'block' }}>
                          {d.toLocaleDateString('es-PE')}
                        </span>
                        <span style={{ fontSize: 10, color: 'var(--text-muted)' }}>
                          {d.toLocaleTimeString('es-PE', { hour: '2-digit', minute: '2-digit' })}
                        </span>
                      </td>

                      <td className="px-4 py-3 whitespace-nowrap">
                        {getBadgeForType(m.type)}
                      </td>

                      <td className="px-4 py-3 whitespace-nowrap">
                        <span style={{ fontSize: 11, fontFamily: 'monospace', color: 'var(--text-secondary)' }}>
                          {m.productCode}
                        </span>
                      </td>

                      <td className="px-4 py-3">
                        <span style={{ fontSize: 12, fontWeight: 600, color: 'var(--text-primary)', display: 'block', maxWidth: 220, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {m.productName}
                        </span>
                      </td>

                      <td className="px-4 py-3 whitespace-nowrap">
                        <span
                          style={{
                            fontSize: 13,
                            fontWeight: 700,
                            color: m.type === 'ENTRADA' ? '#047857' : m.type === 'SALIDA' ? '#1d4ed8' : '#b45309',
                          }}
                        >
                          {m.type === 'ENTRADA' ? `+${m.quantity}` : `-${m.quantity}`}
                        </span>
                      </td>

                      <td className="px-4 py-3 whitespace-nowrap">
                        <div style={{ fontSize: 11 }}>
                          <span style={{ color: 'var(--text-muted)' }}>{m.previousStock}</span>
                          <span style={{ color: 'var(--text-muted)', margin: '0 4px' }}>→</span>
                          <strong style={{ color: 'var(--text-primary)' }}>{m.newStock}</strong>
                        </div>
                      </td>

                      <td className="px-4 py-3">
                        <span style={{ fontSize: 11, color: 'var(--text-secondary)', display: 'block', maxWidth: 220, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                          {m.reason}
                        </span>
                      </td>

                      <td className="px-4 py-3 whitespace-nowrap">
                        <span
                          className="px-2 py-0.5 rounded text-[10px] font-semibold uppercase"
                          style={{ background: 'var(--surface-3)', color: 'var(--text-secondary)' }}
                        >
                          {m.user}
                        </span>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
