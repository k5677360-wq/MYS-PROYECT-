export const MAX_PRODUCT_PHOTOS = 5;
export const MAX_PRODUCT_PHOTO_DATA = 700_000;

export function productPhotos(product: { image?: string; additionalImages?: string[] }): string[] {
  return [...(product.image ? [product.image] : []), ...(product.additionalImages ?? [])];
}
