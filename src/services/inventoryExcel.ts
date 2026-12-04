import { Product } from '../types';
import { importLimit } from '../types/inventory';

const headers = ['Código / SKU', 'Producto', 'Categoría', 'Costo (S/)', 'Precio (S/)', 'Stock', 'Stock mínimo', 'Unidad', 'Ubicación', 'Etiquetas'];
export type ImportRow = Omit<Product, 'id' | 'updatedAt' | 'image'> & { row: number };
export interface ImportIssue { row: number; message: string }
export interface ImportResult { imported: number; issues: ImportIssue[] }

export async function saveInventoryExcel(products?: Product[]) {
  const { default: writeExcelFile } = await import('write-excel-file/browser');
  const rows = (products ?? []).map(product => [
    product.code, product.name, product.category, product.costPrice ?? 0,
    product.sellingPrice, product.stock, product.minStock ?? 0, product.unit,
    product.location ?? '', product.tags.join('; '),
  ]);
  const filename = products ? `Inventario_MYS_${new Date().toISOString().slice(0, 10)}.xlsx` : 'Plantilla_inventario_MYS.xlsx';
  await writeExcelFile([
    headers.map(value => ({ value, fontWeight: 'bold', color: '#FFFFFF', backgroundColor: '#26354A' })),
    ...rows,
  ], {
    sheet: 'Inventario',
    stickyRowsCount: 1,
    columns: [22, 40, 28, 15, 15, 12, 16, 15, 26, 36].map(width => ({ width })),
  }).toFile(filename);
}

export async function readInventoryExcel(file: File): Promise<{ rows: ImportRow[]; issues: ImportIssue[] }> {
  if (!/\.xlsx$/i.test(file.name) || file.size > 2_000_000) throw new Error('Usa un archivo .xlsx de hasta 2 MB.');
  const { readSheet } = await import('read-excel-file/browser');
  const [heading, ...sheet] = await readSheet(file);
  if (!heading || headers.some((header, index) => heading[index] !== header)) {
    throw new Error('Los encabezados no coinciden. Descarga la plantilla y conserva la primera fila.');
  }
  const filled = sheet.map((cells, index) => ({ cells, row: index + 2 }))
    .filter(({ cells }) => cells.some(value => value !== null && value !== ''));
  if (!filled.length || filled.length > importLimit) throw new Error(`El archivo debe tener de 1 a ${importLimit} productos.`);
  const rows: ImportRow[] = [];
  const issues: ImportIssue[] = [];
  for (const { cells, row } of filled) {
    const [sku, name, category, costPrice, sellingPrice, stock, minStock, unit, location, tags] = cells;
    const text = (value: unknown) => typeof value === 'string' ? value.trim() : '';
    const numbers = [costPrice, sellingPrice, stock, minStock].map(value => value ?? 0);
    if (typeof sku !== 'string' || !sku.trim()) {
      issues.push({ row, message: 'Escribe el SKU como texto para conservar los ceros iniciales. Puedes empezar la celda con un apóstrofo.' });
    } else if (numbers.some(value => typeof value !== 'number' || !Number.isFinite(value))) {
      issues.push({ row, message: 'Costo, precio y cantidades deben ser números de Excel.' });
    } else {
      rows.push({
        row, code: sku.trim(), name: text(name), category: text(category),
        costPrice: Number(numbers[0]), sellingPrice: Number(numbers[1]),
        stock: Number(numbers[2]), minStock: Number(numbers[3]), unit: text(unit) || 'Unidad',
        location: text(location), tags: text(tags).split(';').map(tag => tag.trim()).filter(Boolean),
      });
    }
  }
  return { rows, issues };
}
