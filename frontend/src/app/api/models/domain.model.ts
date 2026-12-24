export type EstadoPedido = 'Pendiente' | 'En proceso' | 'Terminado';
export type EstadoCotizacion = 'Pendiente' | 'Aprobada' | 'Rechazada';
export type EstadoPago = 'Pendiente' | 'Confirmado' | 'Rechazado';
export type EstadoProduccion = EstadoPedido;

export interface UsuarioSesion {
  correo: string;
  nombre: string;
  rol: 'CLIENTE' | 'ADMIN';
  dueno: boolean;
  telefono?: string;
  foto?: string;
}

export interface Producto {
  id: number;
  nombre: string;
  categoria: string;
  precio: number | null;
  imagen: string;
  imagenUrl?: string;
  destacado: boolean;
  descripcion: string;
}

export interface Cliente {
  nombre: string;
  correo: string;
  telefono: string;
  foto?: string;
}

export interface AdjuntoPedido {
  etiqueta: string;
  filename: string;
}

export interface Pedido {
  id: number;
  cliente: string;
  correo: string;
  tipo: string;
  producto: string;
  cantidad: number;
  entrega: string | null;
  estado: EstadoPedido;
  detalle: string;
  adjuntos: AdjuntoPedido[];
}

export interface MensajeChat {
  id: number;
  emisor: 'cliente' | 'duena';
  mensaje: string;
  creado_en: string;
}

export interface Resena {
  id: number;
  nombre: string;
  calificacion: number;
  comentario: string;
  creado_en: string;
}

export interface Cotizacion {
  id: number;
  pedido_id: number;
  monto: number;
  base_monto: number;
  detalles: string;
  estado: EstadoCotizacion;
  creada_en: string;
  respondida_en: string | null;
}

export interface Pago {
  id: number;
  pedido_id: number;
  monto: number;
  metodo: 'Transferencia' | 'Yape' | 'Plin' | 'Depósito';
  comprobante: string;
  estado: EstadoPago;
  referencia: string;
  creado_en: string;
  actualizado_en: string | null;
}

export interface EtapaProduccion {
  id: number;
  pedido_id: number;
  etapa: string;
  responsable: string;
  estado: EstadoProduccion;
  inicio: string | null;
  fin: string | null;
  observaciones: string;
}

export interface InsumoInventario {
  id: number;
  nombre: string;
  unidad: string;
  stock: number;
  minimo: number;
  activo: boolean;
}

export interface MovimientoInventario {
  id: number;
  item_id: number;
  nombre: string;
  tipo: 'Entrada' | 'Salida';
  cantidad: number;
  motivo: string;
  creado_en: string;
}
