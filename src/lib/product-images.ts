/**
 * Maps a marketplace product's crop code, category code, and name to a clear,
 * accurate local fallback photograph in `/images/prod-*.jpg`.
 */
export function getProductFallbackImage(
  categoryCode?: string | null,
  cropCode?: string | null,
  productName?: string | null,
): string {
  const name = (productName || '').toLowerCase();
  const crop = (cropCode || '').toUpperCase();
  const cat = (categoryCode || '').toUpperCase();

  if (crop === 'COFFEE' || cat === 'COFFEE' || name.includes('coffee') || name.includes('buna')) {
    return '/images/prod-coffee.jpg';
  }
  if (crop === 'MAIZE' || name.includes('maize') || name.includes('corn')) {
    return '/images/prod-maize.jpg';
  }
  if (crop === 'WHEAT' || name.includes('wheat')) {
    return '/images/prod-wheat.jpg';
  }
  if (crop === 'TEFF' || name.includes('teff')) {
    return '/images/prod-teff.jpg';
  }
  if (crop === 'ONION' || name.includes('onion')) {
    return '/images/prod-onion.jpg';
  }
  if (crop === 'TOMATO' || name.includes('tomato')) {
    return '/images/prod-tomato.jpg';
  }
  if (
    crop === 'HARICOT_BEAN' ||
    name.includes('bean') ||
    cat === 'PULSES' ||
    cat === 'OILSEEDS'
  ) {
    return '/images/prod-beans.jpg';
  }
  if (cat === 'VEGETABLES' || cat === 'FRUITS') {
    return '/images/prod-tomato.jpg';
  }
  return '/images/prod-teff.jpg';
}
