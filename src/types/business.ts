export interface BusinessProfile {
  name: string;
  catalogTitle: string;
  description: string;
  whatsapp: string;
  address: string;
  hours: string;
  logo: string;
}

export const businessTextLimits = {
  name: 60,
  catalogTitle: 90,
  description: 240,
  address: 150,
  hours: 100,
} as const;

export const DEFAULT_BUSINESS: BusinessProfile = {
  name: 'MYS',
  catalogTitle: 'Vitrina de Productos Disponibles en Tienda',
  description: 'Consulta precios y disponibilidad en tienda.',
  whatsapp: '',
  address: '',
  hours: '',
  logo: '',
};

export const MAX_BUSINESS_LOGO_LENGTH = 300_000;

export function normalizeWhatsApp(value: string): string | null {
  const digits = value.replace(/[\s()+-]/g, '');
  if (!digits && !value.trim()) return '';
  return /^[1-9]\d{7,14}$/.test(digits) ? digits : null;
}
