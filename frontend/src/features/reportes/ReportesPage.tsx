import { useEffect, useState, type ReactNode } from 'react'
import { mensajeDeError } from '../../api/cliente'
import { fecha, fechaHora, hoyIso, soles } from '../../utils/formato'
import { ETIQUETA_ACCION, type AccionAuditoria } from '../auditoria/auditoriaApi'
import { ETIQUETA_MOVIMIENTO, type TipoMovimiento } from '../mercaderia/mercaderiaApi'
import { ETIQUETA_ESTADO, type EstadoServicio } from '../servicios/serviciosApi'
import {
    reporteEliminados, reporteInventario, reporteMovimientos, reporteResumenMovimientos,
    reporteServicios, reporteStock, reporteVentas,
    type EstadisticasServicios, type EstadisticasVentas, type EstadoStock, type LineaServicio, type MovimientoReporte,
    type ProductoMovido, type ProductoVendido, type ReporteEliminados, type ReporteInventario, type ReporteServicios,
    type ReporteStock, type ReporteVentas, type ResumenMovimientos, type ServicioResumen, type VentaResumen,
} from './reportesApi'

type Pestana = 'inventario' | 'stock' | 'ventas' | 'movimientos' | 'servicios' | 'eliminados'

const PESTANAS: { id: Pestana; texto: string }[] = [
    { id: 'inventario', texto: 'Inventario valorizado' },
    { id: 'stock', texto: 'Stock por rango' },
    { id: 'ventas', texto: 'Ventas y utilidad' },
    { id: 'movimientos', texto: 'Movimientos del almacén' },
    { id: 'servicios', texto: 'Servicio técnico' },
    { id: 'eliminados', texto: 'Eliminados' },
]

function Tarjeta({ titulo, valor, extra }: { titulo: string; valor: ReactNode; extra?: ReactNode }) {
    return (
        <div className="col-md-3">
            <div className="card card-body text-center h-100">
                <div className="small text-muted">{titulo}</div>
                <div className="fs-4 fw-semibold">{valor}</div>
                {extra && <div className="small text-muted">{extra}</div>}
            </div>
        </div>
    )
}

type Datos =
    | { tipo: 'inventario'; datos: ReporteInventario }
    | { tipo: 'stock'; datos: ReporteStock }
    | { tipo: 'ventas'; datos: ReporteVentas }
    | { tipo: 'movimientos'; datos: MovimientoReporte[]; resumen: ResumenMovimientos }
    | { tipo: 'servicios'; datos: ReporteServicios }
    | { tipo: 'eliminados'; datos: ReporteEliminados }

/* Pide al backend el reporte de la pestaña activa */
function pedirReporte(pestana: Pestana, desde: string, hasta: string, tipoMov: string): Promise<Datos> {
    switch (pestana) {
        case 'inventario':
            return reporteInventario().then(d => ({ tipo: 'inventario' as const, datos: d }))
        case 'stock':
            return reporteStock(desde, hasta).then(d => ({ tipo: 'stock' as const, datos: d }))
        case 'ventas':
            return reporteVentas(desde, hasta).then(d => ({ tipo: 'ventas' as const, datos: d }))
        case 'movimientos':
            return Promise.all([reporteMovimientos(desde, hasta, tipoMov), reporteResumenMovimientos(desde, hasta, tipoMov)])
                .then(([d, resumen]) => ({ tipo: 'movimientos' as const, datos: d, resumen }))
        case 'servicios':
            return reporteServicios(desde, hasta).then(d => ({ tipo: 'servicios' as const, datos: d }))
        case 'eliminados':
            return reporteEliminados(desde, hasta).then(d => ({ tipo: 'eliminados' as const, datos: d }))
    }
}

export default function ReportesPage() {
    const [pestana, setPestana] = useState<Pestana>('inventario')
    const [desde, setDesde] = useState(hoyIso(-30))
    const [hasta, setHasta] = useState(hoyIso())
    const [tipoMov, setTipoMov] = useState('')
    const [resultado, setResultado] = useState<Datos | null>(null)
    const [cargando, setCargando] = useState(true)
    const [error, setError] = useState<string | null>(null)
    const [emitido, setEmitido] = useState('')

    useEffect(() => {
        let vigente = true
        pedirReporte(pestana, desde, hasta, tipoMov)
            .then(r => { if (vigente) { setResultado(r); setError(null); setEmitido(fechaHora(new Date().toISOString())) } })
            .catch(err => { if (vigente) setError(mensajeDeError(err)) })
            .finally(() => { if (vigente) setCargando(false) })
        return () => { vigente = false }
    }, [pestana, desde, hasta, tipoMov])

    /* Cada cambio de filtro vuelve a pedir el reporte */
    function con<T>(set: (v: T) => void) {
        return (v: T) => { setCargando(true); set(v) }
    }

    return (
        <>
            <div className="d-flex justify-content-between align-items-center mb-3 d-print-none">
                <h1 className="h3 text-primary mb-0">Reportes</h1>
                <button className="btn btn-outline-secondary" onClick={() => window.print()}>Imprimir / PDF</button>
            </div>

            <ul className="nav nav-tabs mb-3 d-print-none">
                {PESTANAS.map(p => (
                    <li className="nav-item" key={p.id}>
                        <button className={`nav-link ${pestana === p.id ? 'active' : ''}`} onClick={() => con(setPestana)(p.id)}>{p.texto}</button>
                    </li>
                ))}
            </ul>

            {pestana !== 'inventario' && (
                <div className="row g-2 mb-3 align-items-end d-print-none">
                    <div className="col-md-3">
                        <label className="form-label small mb-1">Desde</label>
                        <input type="date" className="form-control" value={desde} max={hasta} onChange={e => con(setDesde)(e.target.value)} />
                    </div>
                    <div className="col-md-3">
                        <label className="form-label small mb-1">Hasta</label>
                        <input type="date" className="form-control" value={hasta} min={desde} onChange={e => con(setHasta)(e.target.value)} />
                    </div>
                    {pestana === 'movimientos' && (
                        <div className="col-md-4">
                            <label className="form-label small mb-1">Tipo de movimiento</label>
                            <select className="form-select" value={tipoMov} onChange={e => con(setTipoMov)(e.target.value)}>
                                <option value="">Todos</option>
                                {(Object.keys(ETIQUETA_MOVIMIENTO) as TipoMovimiento[]).map(t => <option key={t} value={t}>{ETIQUETA_MOVIMIENTO[t]}</option>)}
                            </select>
                        </div>
                    )}
                </div>
            )}

                <CabeceraImpresion
                titulo={PESTANAS.find(p => p.id === pestana)?.texto ?? ''}
                rango={pestana === 'inventario' ? 'Stock actual del almacén' : `Del ${fecha(desde)} al ${fecha(hasta)}`}
                emitido={emitido} />

            {cargando && <p className="text-muted">Generando reporte...</p>}
            {error && <div className="alert alert-danger">{error}</div>}

            <div className="cuerpo-reporte">
                {!cargando && !error && resultado?.tipo === 'inventario' && <Inventario r={resultado.datos} />}
                {!cargando && !error && resultado?.tipo === 'stock' && <Stock r={resultado.datos} />}
                {!cargando && !error && resultado?.tipo === 'ventas' && <Ventas r={resultado.datos} />}
                {!cargando && !error && resultado?.tipo === 'movimientos' && <Movimientos filas={resultado.datos} resumen={resultado.resumen} tipo={tipoMov} />}
                {!cargando && !error && resultado?.tipo === 'servicios' && <Servicios r={resultado.datos} />}
                {!cargando && !error && resultado?.tipo === 'eliminados' && <Eliminados r={resultado.datos} />}
            </div>
        </>
    )
}

/* Cabecera que solo se ve al imprimir (mismo estilo que los reportes de Jaspersoft) */
function CabeceraImpresion({ titulo, rango, emitido }: { titulo: string; rango: string; emitido: string }) {
    return (
        <div className="cabecera-impresion d-none d-print-flex">
            <div>
                <div className="cabecera-marca">VOLTIO &amp; PEDAL</div>
                <div>Scooters, repuestos y accesorios</div>
                <div>Sistema de control de inventario</div>
            </div>
            <div className="cabecera-caja">
                <div className="cabecera-titulo">{titulo.toUpperCase()}</div>
                <div>{rango}</div>
                <div className="small">Emitido: {emitido}</div>
            </div>
        </div>
    )
}

function Inventario({ r }: { r: ReporteInventario }) {
    return (
        <>
            <div className="row g-3 mb-4">
                <Tarjeta titulo="Productos activos" valor={r.productos} extra={`${r.unidades} unidades`} />
                <Tarjeta titulo="Valor al costo" valor={soles.format(r.valorCosto)} />
                <Tarjeta titulo="Valor a precio de venta" valor={soles.format(r.valorVenta)} />
                <Tarjeta titulo="En o bajo el mínimo" valor={<span className={r.bajoMinimo > 0 ? 'text-danger' : 'text-success'}>{r.bajoMinimo}</span>} />
            </div>
            <table className="table table-sm table-striped align-middle">
                <thead className="table-light">
                    <tr>
                        <th>SKU</th><th>Descripción</th><th>Tipo</th><th>Proveedor</th>
                        <th className="text-end">Stock</th><th className="text-end">Mín.</th>
                        <th className="text-end">Costo unit.</th><th className="text-end">Valor costo</th><th className="text-end">Valor venta</th>
                    </tr>
                </thead>
                <tbody>
                    {r.lineas.map(l => (
                        <tr key={l.sku} className={l.bajoMinimo ? 'table-warning' : ''}>
                            <td>{l.sku}</td><td>{l.descripcion}</td><td>{l.tipo}</td><td>{l.proveedor}</td>
                            <td className="text-end">{l.stock}</td><td className="text-end">{l.stockMinimo}</td>
                            <td className="text-end">{soles.format(l.costoUnitario)}</td>
                            <td className="text-end">{soles.format(l.valorCosto)}</td>
                            <td className="text-end">{soles.format(l.valorVenta)}</td>
                        </tr>
                    ))}
                </tbody>
                <tfoot>
                    <tr className="fw-bold">
                        <td colSpan={7} className="text-end">Totales</td>
                        <td className="text-end">{soles.format(r.valorCosto)}</td>
                        <td className="text-end">{soles.format(r.valorVenta)}</td>
                    </tr>
                </tfoot>
            </table>
            <p className="small text-muted">Generado el {fechaHora(r.generado)}.</p>
        </>
    )
}

/* ---------- Stock por rango: inicial + entradas − salidas = final ---------- */

const ETIQUETA_STOCK: Record<EstadoStock, string> = { AGOTADO: 'Agotado', BAJO_MINIMO: 'Bajo mínimo', NORMAL: 'Normal' }
const COLOR_STOCK: Record<EstadoStock, string> = { AGOTADO: 'text-bg-danger', BAJO_MINIMO: 'text-bg-warning', NORMAL: 'text-bg-success' }

function Stock({ r }: { r: ReporteStock }) {
    return (
        <>
            <p className="text-muted">Del {fecha(r.desde)} al {fecha(r.hasta)}</p>
            <div className="row g-3 mb-3">
                <Tarjeta titulo="Productos" valor={r.totalProductos} extra={`${r.normales} en estado normal`} />
                <Tarjeta titulo="Agotados" valor={<span className={r.agotados > 0 ? 'text-danger' : 'text-success'}>{r.agotados}</span>} />
                <Tarjeta titulo="Bajo el mínimo (sin agotados)" valor={<span className={r.bajoMinimo > 0 ? 'text-warning' : 'text-success'}>{r.bajoMinimo}</span>} />
                <Tarjeta titulo="Con descuadre" valor={<span className={r.conDescuadre > 0 ? 'text-danger' : 'text-success'}>{r.conDescuadre}</span>} />
            </div>
            <div className="row g-3 mb-4">
                <Tarjeta titulo="Unidades que entraron" valor={<span className="text-success">+{r.totalEntradas}</span>} />
                <Tarjeta titulo="Unidades que salieron" valor={<span className="text-danger">−{r.totalSalidas}</span>} />
                <Tarjeta titulo="Producto con mayor caída"
                    valor={r.mayorCaida ? `${r.mayorCaida.unidades} u.` : '—'}
                    extra={r.mayorCaida ? `${r.mayorCaida.sku} · ${r.mayorCaida.descripcion}` : 'Ningún producto bajó de stock'} />
            </div>
            <table className="table table-sm table-striped align-middle">
                <thead className="table-light">
                    <tr>
                        <th>SKU</th><th>Descripción</th><th>Tipo</th>
                        <th className="text-end">Inicial</th><th className="text-end">Entradas</th><th className="text-end">Salidas</th>
                        <th className="text-end">Final</th><th className="text-end">Mín.</th><th>Estado</th><th className="text-end">Descuadre</th>
                    </tr>
                </thead>
                <tbody>
                    {r.lineas.length === 0 && <tr><td colSpan={10} className="text-center text-muted">Sin productos.</td></tr>}
                    {r.lineas.map(l => (
                        <tr key={l.sku}>
                            <td>{l.sku}</td><td>{l.descripcion}</td><td>{l.tipo}</td>
                            <td className="text-end">{l.inicial}</td>
                            <td className="text-end text-success">{l.entradas > 0 ? `+${l.entradas}` : 0}</td>
                            <td className="text-end text-danger">{l.salidas > 0 ? `−${l.salidas}` : 0}</td>
                            <td className="text-end fw-semibold">{l.finalStock}</td>
                            <td className="text-end">{l.stockMinimo}</td>
                            <td><span className={`badge ${COLOR_STOCK[l.estado]}`}>{ETIQUETA_STOCK[l.estado]}</span></td>
                            <td className={`text-end ${l.descuadre !== 0 ? 'text-danger fw-bold' : 'text-muted'}`}>{l.descuadre !== 0 ? l.descuadre : '—'}</td>
                        </tr>
                    ))}
                </tbody>
            </table>
            <p className="small text-muted">
                Descuadre: stock inicial + entradas − salidas no coincide con el stock final
                {r.llegaHoy ? ' (como el rango llega hasta hoy, se compara con el stock actual del producto).' : '.'}
            </p>
        </>
    )
}

/* ---------- Ventas ---------- */

function EstadisticasDeVentas({ e }: { e: EstadisticasVentas }) {
    const venta = (v: VentaResumen) => `${v.comprobante} · ${v.cliente}`
    const producto = (p: ProductoVendido) => `${p.sku} · ${p.descripcion}`
    return (
        <>
            <h6 className="mt-4">Análisis del periodo</h6>
            <div className="row g-3 mb-3">
                <Tarjeta titulo="Venta más alta" valor={soles.format(e.mayorVenta.total)} extra={venta(e.mayorVenta)} />
                <Tarjeta titulo="Venta más baja" valor={soles.format(e.menorVenta.total)} extra={venta(e.menorVenta)} />
                <Tarjeta titulo="Más productos en una venta" valor={`${e.conMasUnidades.unidades} u.`} extra={venta(e.conMasUnidades)} />
                <Tarjeta titulo="Ticket promedio" valor={soles.format(e.ticketPromedio)} extra={`${e.unidadesPorVenta} unidades por venta`} />
            </div>
            <div className="row g-3 mb-3">
                <Tarjeta titulo="Promedio por día con ventas" valor={soles.format(e.promedioPorDia)} />
                <Tarjeta titulo="Mejor día" valor={soles.format(e.mejorDia.total)} extra={`${fecha(e.mejorDia.fecha)} · ${e.mejorDia.ventas} venta(s)`} />
                <Tarjeta titulo="Día más bajo" valor={soles.format(e.peorDia.total)} extra={`${fecha(e.peorDia.fecha)} · ${e.peorDia.ventas} venta(s)`} />
                <Tarjeta titulo="Producto más vendido" valor={`${e.masVendido.cantidad} u.`} extra={producto(e.masVendido)} />
            </div>
            <div className="row g-3 mb-4">
                <Tarjeta titulo="Producto menos vendido" valor={`${e.menosVendido.cantidad} u.`} extra={producto(e.menosVendido)} />
                <Tarjeta titulo="Más rentable" valor={<span className="text-success">{soles.format(e.masRentable.utilidad)}</span>} extra={producto(e.masRentable)} />
                <Tarjeta titulo="Menos rentable" valor={soles.format(e.menosRentable.utilidad)} extra={producto(e.menosRentable)} />
            </div>
        </>
    )
}

function Ventas({ r }: { r: ReporteVentas }) {
    return (
        <>
            <p className="text-muted">Del {fecha(r.desde)} al {fecha(r.hasta)}</p>
            <div className="row g-3 mb-4">
                <Tarjeta titulo="Ventas válidas" valor={r.cantidadVentas} extra={`${r.ventasAnuladas} anulada(s)`} />
                <Tarjeta titulo="Total vendido" valor={soles.format(r.totalVendido)} />
                <Tarjeta titulo="Costo de lo vendido" valor={soles.format(r.costoTotal)} />
                <Tarjeta titulo="Utilidad bruta" valor={<span className="text-success">{soles.format(r.utilidad)}</span>} extra={`Margen ${r.margen}%`} />
            </div>
            {r.estadisticas && <EstadisticasDeVentas e={r.estadisticas} />}
            <div className="row g-4">
                <div className="col-lg-7">
                    <h6>Productos más vendidos</h6>
                    <table className="table table-sm table-striped">
                        <thead className="table-light">
                            <tr><th>SKU</th><th>Descripción</th><th className="text-end">Cant.</th><th className="text-end">Importe</th><th className="text-end">Utilidad</th></tr>
                        </thead>
                        <tbody>
                            {r.productos.length === 0 && <tr><td colSpan={5} className="text-center text-muted">Sin ventas en el rango.</td></tr>}
                            {r.productos.map(p => (
                                <tr key={p.sku}>
                                    <td>{p.sku}</td><td>{p.descripcion}</td><td className="text-end">{p.cantidad}</td>
                                    <td className="text-end">{soles.format(p.importe)}</td><td className="text-end">{soles.format(p.utilidad)}</td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
                <div className="col-lg-5">
                    <h6>Ventas por día</h6>
                    <table className="table table-sm table-striped">
                        <thead className="table-light"><tr><th>Fecha</th><th className="text-end">Ventas</th><th className="text-end">Total</th></tr></thead>
                        <tbody>
                            {r.porDia.length === 0 && <tr><td colSpan={3} className="text-center text-muted">—</td></tr>}
                            {r.porDia.map(d => (
                                <tr key={d.fecha}><td>{fecha(d.fecha)}</td><td className="text-end">{d.ventas}</td><td className="text-end">{soles.format(d.total)}</td></tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            </div>
        </>
    )
}

/* ---------- Movimientos ---------- */

/* Días que abarca el rango (para promedios por día) */
const diasDelRango = (desde: string, hasta: string) =>
    Math.max(1, Math.round((Date.parse(hasta) - Date.parse(desde)) / 86400000) + 1)

/* Muestra hasta 5 elementos (uno por línea); si hay más, agrega "y N más" */
function lista(items: string[]) {
    return (
        <>
            {items.slice(0, 5).map((t, i) => <div key={i}>{t}</div>)}
            {items.length > 5 && <div>y {items.length - 5} más</div>}
        </>
    )
}

function ResumenDeMovimientos({ s, tipo }: { s: ResumenMovimientos; tipo: string }) {
    const etiqueta = (t: string) => ETIQUETA_MOVIMIENTO[t as TipoMovimiento] ?? t
    const producto = (p: ProductoMovido) => `${p.sku} · ${p.descripcion}`
    const movimiento = (m: MovimientoReporte) => `${m.sku} · ${etiqueta(m.tipo)}`
    const titulo = (n: number, uno: string, varios: string) => (n > 1 ? varios : uno)
    const hayEntradas = s.unidadesEntradas > 0
    const haySalidas = s.unidadesSalidas > 0
    const entradasPorDia = Math.round((s.unidadesEntradas / diasDelRango(s.desde, s.hasta)) * 100) / 100
    const masSalidas = s.productosMasSalidas
    const menosSalidas = s.productosMenosSalidas
    const masEntradas = s.productosMasEntradas
    const mayores = s.movimientosMayores
    const menores = s.movimientosMenores
    return (
        <>
            <h6 className="mt-4">
                Análisis del periodo{' '}
                <span className="small text-muted fw-normal">({tipo ? `solo ${etiqueta(tipo).toLowerCase()}` : 'todos los tipos de movimiento'})</span>
            </h6>
            <div className="row g-3 mb-4">
                {haySalidas && <Tarjeta titulo="Salidas por día (promedio)" valor={`${s.salidasPorDia} u.`} />}
                {hayEntradas && <Tarjeta titulo="Entradas por día (promedio)" valor={`${entradasPorDia} u.`} />}
                <Tarjeta titulo="Unidades por movimiento" valor={s.unidadesPorMovimiento} />
                {masSalidas.length > 0 && <Tarjeta titulo={titulo(masSalidas.length, 'Producto con más salidas', 'Productos con más salidas (empate)')}
                    valor={`${masSalidas[0].unidades} u.`} extra={lista(masSalidas.map(producto))} />}
                {menosSalidas.length > 0 && <Tarjeta titulo={titulo(menosSalidas.length, 'Producto con menos salidas', 'Productos con menos salidas (empate)')}
                    valor={`${menosSalidas[0].unidades} u.`} extra={lista(menosSalidas.map(producto))} />}
                {masEntradas.length > 0 && <Tarjeta titulo={titulo(masEntradas.length, 'Producto con más entradas', 'Productos con más entradas (empate)')}
                    valor={`${masEntradas[0].unidades} u.`} extra={lista(masEntradas.map(producto))} />}
                {mayores.length > 0 && <Tarjeta titulo={titulo(mayores.length, 'Movimiento más grande', 'Movimientos más grandes (empate)')}
                    valor={`${mayores[0].cantidad} u.`} extra={lista(mayores.map(movimiento))} />}
                {menores.length > 0 && <Tarjeta titulo={titulo(menores.length, 'Movimiento más pequeño', 'Movimientos más pequeños (empate)')}
                    valor={`${menores[0].cantidad} u.`} extra={lista(menores.map(movimiento))} />}
                {!tipo && <Tarjeta titulo="Movimientos por tipo" valor={s.totalMovimientos}
                    extra={Object.entries(s.porTipo).map(([t, n]) => `${etiqueta(t)}: ${n}`).join(' · ')} />}
            </div>
        </>
    )
}

function Movimientos({ filas, resumen, tipo }: { filas: MovimientoReporte[]; resumen: ResumenMovimientos; tipo: string }) {
    const entradas = filas.filter(f => f.entrada).reduce((s, f) => s + f.cantidad, 0)
    const salidas = filas.filter(f => !f.entrada).reduce((s, f) => s + f.cantidad, 0)
    return (
        <>
            <div className="row g-3 mb-4">
                <Tarjeta titulo="Movimientos" valor={filas.length} />
                {(!tipo || entradas > 0) && <Tarjeta titulo="Unidades que entraron" valor={<span className="text-success">+{entradas}</span>} />}
                {(!tipo || salidas > 0) && <Tarjeta titulo="Unidades que salieron" valor={<span className="text-danger">−{salidas}</span>} />}
            </div>
            {resumen.totalMovimientos > 0 && <ResumenDeMovimientos s={resumen} tipo={tipo} />}
            <table className="table table-sm table-striped align-middle">
                <thead className="table-light">
                    <tr><th>Fecha</th><th>Movimiento</th><th>Producto</th><th>Origen</th><th>Usuario</th><th className="text-end">Cant.</th><th className="text-end">Saldo</th></tr>
                </thead>
                <tbody>
                    {filas.length === 0 && <tr><td colSpan={7} className="text-center text-muted">Sin movimientos en el rango.</td></tr>}
                    {filas.map((f, i) => (
                        <tr key={i}>
                            <td className="text-nowrap">{fechaHora(f.fechaHora)}</td>
                            <td>
                                <span className={`badge ${f.entrada ? 'text-bg-success' : 'text-bg-danger'}`}>{ETIQUETA_MOVIMIENTO[f.tipo as TipoMovimiento] ?? f.tipo}</span>
                                {f.observacion && <div className="small text-muted">{f.observacion}</div>}
                            </td>
                            <td>{f.sku} · {f.descripcion}</td>
                            <td>{f.origen}</td>
                            <td>{f.usuario}</td>
                            <td className={`text-end ${f.entrada ? 'text-success' : 'text-danger'}`}>{f.entrada ? '+' : '−'}{f.cantidad}</td>
                            <td className="text-end">{f.stockAnterior} → <strong>{f.stockResultante}</strong></td>
                        </tr>
                    ))}
                </tbody>
            </table>
        </>
    )
}

/* ---------- Servicio técnico ---------- */

const dias = (n: number) => `${n} ${n === 1 ? 'día' : 'días'}`

function EstadisticasDeServicios({ e }: { e: EstadisticasServicios }) {
    const servicio = (s: ServicioResumen) => `${s.numeroSerie} · ${s.cliente}`
    return (
        <>
            <h6 className="mt-4">Análisis del periodo</h6>
            <div className="row g-3 mb-4">
                <Tarjeta titulo="Tiempo promedio de reparación"
                    valor={e.diasPromedioReparacion !== null ? dias(e.diasPromedioReparacion) : '—'}
                    extra="Solo órdenes entregadas" />
                <Tarjeta titulo="Reparación más rápida" valor={e.masRapido ? dias(e.masRapido.dias) : '—'}
                    extra={e.masRapido ? servicio(e.masRapido) : undefined} />
                <Tarjeta titulo="Reparación más lenta" valor={e.masLento ? dias(e.masLento.dias) : '—'}
                    extra={e.masLento ? servicio(e.masLento) : undefined} />
                <Tarjeta titulo="Pendiente más antigua" valor={e.masAntiguoPendiente ? dias(e.masAntiguoPendiente.dias) : '—'}
                    extra={e.masAntiguoPendiente ? `${servicio(e.masAntiguoPendiente)} · ${e.masAntiguoPendiente.scooter}` : 'No hay órdenes pendientes'} />
                <Tarjeta titulo="Repuestos por servicio" valor={`${e.repuestosPorServicio} u.`} />
                <Tarjeta titulo="Cubiertas por garantía" valor={`${e.porcentajeGarantia}%`} />
            </div>
        </>
    )
}

const ORDEN_ESTADOS: EstadoServicio[] = ['INGRESADO', 'EN_REPARACION', 'ESPERANDO_REPUESTO', 'LISTO_PARA_ENTREGA', 'ENTREGADO']

/* Listado de órdenes agrupado por estado (como el reporte de Jaspersoft) */
function DetalleServicios({ lineas }: { lineas: LineaServicio[] }) {
    return (
        <>
            <h6 className="mt-2">Detalle de las órdenes por estado</h6>
            <table className="table table-sm table-striped align-middle">
                <thead className="table-light">
                    <tr>
                        <th>Fecha ingreso</th><th>Fecha entrega</th><th>Cliente</th><th>Scooter</th>
                        <th>N° serie</th><th>Falla reportada</th><th>Técnico</th><th>Garantía</th>
                    </tr>
                </thead>
                {lineas.length === 0 && <tbody><tr><td colSpan={8} className="text-center text-muted">Sin órdenes en el rango.</td></tr></tbody>}
                {ORDEN_ESTADOS.map(estado => {
                    const filas = lineas.filter(l => l.estado === estado)
                    if (filas.length === 0) return null
                    return (
                        <tbody key={estado}>
                            <tr className="table-active fw-semibold"><td colSpan={8}>{ETIQUETA_ESTADO[estado]}</td></tr>
                            {filas.map(l => (
                                <tr key={`${l.numeroSerie}-${l.fechaIngreso}`}>
                                    <td className="text-nowrap">{fechaHora(l.fechaIngreso)}</td>
                                    <td className="text-nowrap">{l.fechaEntrega ? fechaHora(l.fechaEntrega) : '—'}</td>
                                    <td>{l.cliente}</td>
                                    <td>{l.scooter}</td>
                                    <td className="text-nowrap">{l.numeroSerie}</td>
                                    <td>{l.falla}</td>
                                    <td>{l.tecnico}</td>
                                    <td>{l.garantia ? 'Sí' : 'No'}</td>
                                </tr>
                            ))}
                            <tr><td colSpan={8} className="text-end fw-bold">SERVICIOS EN ESTE ESTADO: {filas.length}</td></tr>
                        </tbody>
                    )
                })}
            </table>
        </>
    )
}

function Servicios({ r }: { r: ReporteServicios }) {
    return (
        <>
            <p className="text-muted">Órdenes ingresadas del {fecha(r.desde)} al {fecha(r.hasta)}</p>
            <div className="row g-3 mb-4">
                <Tarjeta titulo="Órdenes de servicio" valor={r.total} extra={`${r.entregados} entregadas`} />
                <Tarjeta titulo="Cubiertas por garantía" valor={r.cubiertosPorGarantia} />
                <Tarjeta titulo="Repuestos usados (valor)" valor={soles.format(r.importeRepuestos)} />
                <Tarjeta titulo="Repuestos cobrados" valor={soles.format(r.importeCobrado)} />
            </div>
            {r.estadisticas && <EstadisticasDeServicios e={r.estadisticas} />}
            <DetalleServicios lineas={r.lineas} />
            <div className="row g-4">
                <div className="col-lg-5">
                    <h6>Resumen por estado</h6>
                    <table className="table table-sm">
                        <tbody>
                            {Object.entries(r.porEstado).map(([estado, n]) => (
                                <tr key={estado}><td>{ETIQUETA_ESTADO[estado as EstadoServicio] ?? estado}</td><td className="text-end">{n}</td></tr>
                            ))}
                        </tbody>
                    </table>
                </div>
                <div className="col-lg-7">
                    <h6>Repuestos usados</h6>
                    <table className="table table-sm">
                        <thead className="table-light"><tr><th>Repuesto</th><th className="text-end">Cant.</th><th className="text-end">Importe</th></tr></thead>
                        <tbody>
                            {r.repuestos.length === 0 && <tr><td colSpan={3} className="text-center text-muted">—</td></tr>}
                            {r.repuestos.map(x => <tr key={x.sku}><td>{x.sku} · {x.descripcion}</td><td className="text-end">{x.cantidad}</td><td className="text-end">{soles.format(x.importe)}</td></tr>)}
                        </tbody>
                    </table>
                </div>
            </div>
        </>
    )
}

/* ---------- Eliminados (bajas, reactivaciones y eliminaciones) ---------- */

const COLOR_ACCION: Record<AccionAuditoria, string> = {
    INACTIVACION: 'text-bg-warning',
    REACTIVACION: 'text-bg-success',
    ELIMINACION_FISICA: 'text-bg-danger',
}

function Eliminados({ r }: { r: ReporteEliminados }) {
    return (
        <>
            <p className="text-muted">Del {fecha(r.desde)} al {fecha(r.hasta)}</p>
 <div className="row g-3 mb-3">
                <Tarjeta titulo="Registros del periodo" valor={r.totalRegistros} extra={`${r.registrosDistintos} registro(s) distinto(s)`} />
                <Tarjeta titulo="Bajas" valor={r.bajas} />
                <Tarjeta titulo="Reactivaciones" valor={r.reactivaciones} />
                <Tarjeta titulo="Dados de baja y hoy activos" valor={r.reactivadosDespues} />
            </div>
            <div className="row g-3 mb-4">
                <Tarjeta titulo="Dados de baja y hoy activos" valor={r.reactivadosDespues} />
                <Tarjeta titulo="Bajas con stock pendiente" valor={<span className={r.bajasConStockPendiente > 0 ? 'text-danger' : 'text-success'}>{r.bajasConStockPendiente}</span>}
                    extra="Productos inactivos con unidades en stock" />
                <Tarjeta titulo="Por tipo de registro" valor={Object.keys(r.porEntidad).length}
                    extra={Object.entries(r.porEntidad).map(([e, n]) => `${e.replace('_', ' ').toLowerCase()}: ${n}`).join(' · ')} />
            </div>
            <table className="table table-sm table-striped align-middle">
                <thead className="table-light">
                    <tr>
                        <th>Fecha</th><th>Acción</th><th>Tipo</th><th>Código</th><th>Descripción</th>
                        <th>Motivo</th><th>Usuario</th><th>Estado actual</th><th className="text-end">Stock</th>
                    </tr>
                </thead>
                <tbody>
                    {r.lineas.length === 0 && <tr><td colSpan={9} className="text-center text-muted">Sin registros en el rango.</td></tr>}
                    {r.lineas.map((l, i) => (
                        <tr key={i}>
                            <td className="text-nowrap">{fechaHora(l.fechaHora)}</td>
                            <td><span className={`badge ${COLOR_ACCION[l.accion as AccionAuditoria] ?? 'text-bg-secondary'}`}>{ETIQUETA_ACCION[l.accion as AccionAuditoria] ?? l.accion}</span></td>
                            <td>{l.entidad.replace('_', ' ').toLowerCase()}</td>
                            <td>{l.codigo}</td>
                            <td>{l.descripcion}</td>
                            <td>{l.motivo}</td>
                            <td>{l.usuario}</td>
                            <td>{l.estadoActual}</td>
                            <td className="text-end">{l.stock ?? '—'}</td>
                        </tr>
                    ))}
                </tbody>
            </table>
        </>
    )
}
