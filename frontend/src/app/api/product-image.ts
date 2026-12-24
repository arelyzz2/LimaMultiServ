import { Producto } from './models/domain.model';

export function defaultProductImage(product: Producto): string {
  const description = normalize(`${product.nombre} ${product.categoria}`);
  if (description.includes('santa rosa')) return '/assets/capa-santa-rosa.png';
  if (description.includes('senor de huanca')) return '/assets/estandarte-senor-huanca.png';
  if (description.includes('apurimac')) return '/assets/estandarte-apurimac.png';
  if (description.includes('ceba')) return '/assets/estandarte-ceba.png';
  if (description.includes('bandera')) return '/assets/estandarte-apurimac.png';
  if (description.includes('banda')) return '/assets/bandas-honor.png';
  if (description.includes('capa')) return '/assets/capa-patronal-dorada.png';
  if (description.includes('banderola')) return '/assets/banderola1.jpg';
  return '';
}

export function productImageSource(product: Producto, apiUrl: string): string {
  const image = product.imagenUrl?.trim() || product.imagen || defaultProductImage(product);
  if (!image) return '';

  const apiRoot = apiUrl.replace(/\/$/, '');
  if (/^https?:\/\//i.test(image) || image.startsWith('/')) {
    return image.startsWith('/uploads/') ? `${apiRoot}${image}` : image;
  }
  const normalized = image.replace(/\\/g, '/');
  return normalized.startsWith('uploads/')
    ? `${apiRoot}/uploads/${normalized.slice('uploads/'.length)}`
    : `/assets/${normalized.replace(/^\/+/, '')}`;
}

function normalize(value: string): string {
  return value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toLowerCase();
}
