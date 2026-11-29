import { api } from '../../api/cliente'

/* Espejos de ReporteResponses.java */
export interface ReporteInventario {
    generado: string
    productos: number
    unidades: number
    bajoMinimo: number
    valorCosto: number
    valorVenta: number
    lineas: {
        sku: string; descripcion: string; tipo: string; proveedor: string
        stock: number; stockMinimo: number; costoUnitario: number; precioVenta: number
        valorCosto: number; valorVenta: number; bajoMinimo: boolean
    }[]
}

/* ---------- Ventas ---------- */
export interface ProductoVendido { sku: string; descripcion: string; cantidad: number; importe: number; utilidad: number }
export interface VentaDia { fecha: string; ventas: number; total: number }
export interface VentaResumen { comprobante: string; fechaHora: string; cliente: string; unidades: number; total: number }

/* Máximos, mínimos y promedios (null si no hubo ventas en el rango) */
export interface EstadisticasVentas {
    mayorVenta: VentaResumen
    menorVenta: VentaResumen
    conMasUnidades: VentaResumen
    ticketPromedio: number
    unidadesPorVenta: number
    promedioPorDia: number
    mejorDia: VentaDia
    peorDia: VentaDia
    masVendido: ProductoVendido
    menosVendido: ProductoVendido
    masRentable: ProductoVendido
    menosRentable: ProductoVendido
}

export interface ReporteVentas {
    desde: string
    hasta: string
    cantidadVentas: number
    ventasAnuladas: number
    totalVendido: number
    costoTotal: number
    utilidad: number
    margen: number
    productos: ProductoVendido[]
    porDia: VentaDia[]
    estadisticas: EstadisticasVentas | null
}

/* ---------- Movimientos ---------- */
export interface MovimientoReporte {
    fechaHora: string; tipo: string; entrada: boolean; sku: string; descripcion: string
    cantidad: number; stockAnterior: number; stockResultante: number; usuario: string; origen: string; observacion: string | null
}

export interface ProductoMovido { sku: string; descripcion: string; unidades: number }

export interface ResumenMovimientos {
    desde: string
    hasta: string
    totalMovimientos: number
    unidadesEntradas: number
    unidadesSalidas: number
    salidasPorDia: number
    unidadesPorMovimiento: number
    movimientosMayores: MovimientoReporte[]
    movimientosMenores: MovimientoReporte[]
    productosMasSalidas: ProductoMovido[]
    productosMenosSalidas: ProductoMovido[]
    productosMasEntradas: ProductoMovido[]
    porTipo: Record<string, number>
}

/* ---------- Servicio técnico ---------- */
export interface ServicioResumen { id: number; numeroSerie: string; cliente: string; scooter: string; dias: number }

export interface EstadisticasServicios {
    diasPromedioReparacion: number | null
    masRapido: ServicioResumen | null
    masLento: ServicioResumen | null
    masAntiguoPendiente: ServicioResumen | null
    repuestosPorServicio: number
    porcentajeGarantia: number
}

export interface LineaServicio {
    fechaIngreso: string; fechaEntrega: string | null; cliente: string; scooter: string
    numeroSerie: string; falla: string; estado: string; tecnico: string; garantia: boolean
}

export interface ReporteServicios {
    desde: string
    hasta: string
    total: number
    entregados: number
    cubiertosPorGarantia: number
    porEstado: Record<string, number>
    porTecnico: { tecnico: string; asignados: number; entregados: number }[]
    repuestos: { sku: string; descripcion: string; cantidad: number; importe: number }[]
    importeRepuestos: number
    importeCobrado: number
    estadisticas: EstadisticasServicios | null
    lineas: LineaServicio[]
}

/* ---------- Stock por rango ---------- */
export type EstadoStock = 'AGOTADO' | 'BAJO_MINIMO' | 'NORMAL'

export interface LineaStock {
    sku: string; descripcion: string; tipo: string
    inicial: number; entradas: number; salidas: number; finalStock: number
    stockMinimo: number; estado: EstadoStock; descuadre: number
}

export interface ReporteStock {
    desde: string
    hasta: string
    llegaHoy: boolean
    totalProductos: number
    agotados: number
    bajoMinimo: number
    normales: number
    conDescuadre: number
    totalEntradas: number
    totalSalidas: number
    mayorCaida: { sku: string; descripcion: string; unidades: number } | null
    lineas: LineaStock[]
}

/* ---------- Eliminados ---------- */
export interface LineaEliminado {
    fechaHora: string; entidad: string; codigo: string; descripcion: string
    accion: string; motivo: string; usuario: string; estadoActual: string; stock: number | null
}

export interface ReporteEliminados {
    desde: string
    hasta: string
    totalRegistros: number
    bajas: number
    reactivaciones: number
    registrosDistintos: number
    reactivadosDespues: number
    bajasConStockPendiente: number
    porEntidad: Record<string, number>
    lineas: LineaEliminado[]
}

const rango = (desde: string, hasta: string) => `desde=${desde}&hasta=${hasta}`

export const reporteInventario = () => api<ReporteInventario>('/api/reportes/inventario')
export const reporteVentas = (desde: string, hasta: string) => api<ReporteVentas>(`/api/reportes/ventas?${rango(desde, hasta)}`)
export const reporteMovimientos = (desde: string, hasta: string, tipo: string) =>
    api<MovimientoReporte[]>(`/api/reportes/movimientos?${rango(desde, hasta)}${tipo ? `&tipo=${tipo}` : ''}`)
export const reporteResumenMovimientos = (desde: string, hasta: string, tipo: string) =>
    api<ResumenMovimientos>(`/api/reportes/movimientos/resumen?${rango(desde, hasta)}${tipo ? `&tipo=${tipo}` : ''}`)
export const reporteServicios = (desde: string, hasta: string) => api<ReporteServicios>(`/api/reportes/servicios?${rango(desde, hasta)}`)
export const reporteStock = (desde: string, hasta: string) => api<ReporteStock>(`/api/reportes/stock?${rango(desde, hasta)}`)
export const reporteEliminados = (desde: string, hasta: string) => api<ReporteEliminados>(`/api/reportes/eliminados?${rango(desde, hasta)}`)