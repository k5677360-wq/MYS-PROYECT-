import { BusinessProfile, DEFAULT_BUSINESS, normalizeWhatsApp } from '../types/business';

export function businessForCatalog(saved?: BusinessProfile | null): BusinessProfile {
  return saved ?? {
    ...DEFAULT_BUSINESS,
    whatsapp: normalizeWhatsApp(String(import.meta.env.VITE_WHATSAPP_NUMBER ?? '')) ?? '',
  };
}

export function whatsAppLink(number: string, message: string): string {
  return `https://wa.me/${number}?text=${encodeURIComponent(message)}`;
}
