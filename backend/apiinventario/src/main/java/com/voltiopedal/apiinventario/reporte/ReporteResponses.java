package com.voltiopedal.apiinventario.reporte;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;

/* Respuestas de los reportes gerenciales (solo lectura) */
public final class ReporteResponses {

    private ReporteResponses() { }

    /* ---------- Inventario valorizado ---------- */
    public record Inventario(
        LocalDateTime generado,
        int productos,
        int unidades,
        int bajoMinimo,
        BigDecimal valorCosto,
        BigDecimal valorVenta,
        List<LineaInventario> lineas
    ) {}

    public record LineaInventario(
        String sku, String descripcion, String tipo, String proveedor,
        Integer stock, Integer stockMinimo, BigDecimal costoUnitario, BigDecimal precioVenta,
        BigDecimal valorCosto, BigDecimal valorVenta, boolean bajoMinimo
    ) {}

    /* ---------- Ventas ---------- */
    public record Ventas(
        LocalDate desde, LocalDate hasta,
        int cantidadVentas, int ventasAnuladas,
        BigDecimal totalVendido, BigDecimal costoTotal, BigDecimal utilidad, BigDecimal margen,
        List<ProductoVendido> productos,
        List<VentaDia> porDia,
        EstadisticasVentas estadisticas
    ) {}

    public record ProductoVendido(String sku, String descripcion, int cantidad, BigDecimal importe, BigDecimal utilidad) {}

    public record VentaDia(LocalDate fecha, int ventas, BigDecimal total) {}

    /* Una venta resumida (para mostrar la mayor, la menor, etc.) */
    public record VentaResumen(String comprobante, LocalDateTime fechaHora, String cliente, int unidades, BigDecimal total) {}

    /* Máximos, mínimos y promedios del periodo (null si no hubo ventas) */
    public record EstadisticasVentas(
        VentaResumen mayorVenta, VentaResumen menorVenta, VentaResumen conMasUnidades,
        BigDecimal ticketPromedio, BigDecimal unidadesPorVenta, BigDecimal promedioPorDia,
        VentaDia mejorDia, VentaDia peorDia,
        ProductoVendido masVendido, ProductoVendido menosVendido,
        ProductoVendido masRentable, ProductoVendido menosRentable
    ) {}

    /* ---------- Movimientos (kardex general) ---------- */
    public record Movimiento(
        LocalDateTime fechaHora, String tipo, boolean entrada, String sku, String descripcion,
        Integer cantidad, Integer stockAnterior, Integer stockResultante, String usuario, String origen, String observacion
    ) {}

    /* ---------- Servicio técnico ---------- */
    public record Servicios(
        LocalDate desde, LocalDate hasta,
        int total, int entregados, int cubiertosPorGarantia,
        Map<String, Long> porEstado,
        List<ServiciosTecnico> porTecnico,
        List<RepuestoConsumido> repuestos,
        BigDecimal importeRepuestos, BigDecimal importeCobrado,
        EstadisticasServicios estadisticas,
        List<LineaServicio> lineas
    ) {}

    public record ServiciosTecnico(String tecnico, long asignados, long entregados) {}

    public record RepuestoConsumido(String sku, String descripcion, int cantidad, BigDecimal importe) {}


    /* ---------- Stock por rango (inicial, entradas, salidas y final) ---------- */
    public record Stock(
        LocalDate desde, LocalDate hasta, boolean llegaHoy,
        int totalProductos, int agotados, int bajoMinimo, int normales, int conDescuadre,
        int totalEntradas, int totalSalidas,
        ProductoCaida mayorCaida,
        List<LineaStock> lineas
    ) {}

    public record ProductoCaida(String sku, String descripcion, int unidades) {}

    public record LineaStock(
        String sku, String descripcion, String tipo,
        int inicial, int entradas, int salidas, int finalStock,
        Integer stockMinimo, String estado, int descuadre
    ) {}

    /* ---------- Estadísticas de movimientos (endpoint aparte para no romper la lista) ---------- */
    public record ProductoMovido(String sku, String descripcion, int unidades) {}

    public record ResumenMovimientos(
        LocalDate desde, LocalDate hasta,
        int totalMovimientos, int unidadesEntradas, int unidadesSalidas,
        BigDecimal salidasPorDia, BigDecimal unidadesPorMovimiento,
        List<Movimiento> movimientosMayores, List<Movimiento> movimientosMenores,
        List<ProductoMovido> productosMasSalidas, List<ProductoMovido> productosMenosSalidas, List<ProductoMovido> productosMasEntradas,
        Map<String, Long> porTipo
    ) {}

    /* ---------- Estadísticas de servicio técnico ---------- */
    public record ServicioResumen(Integer id, String numeroSerie, String cliente, String scooter, BigDecimal dias) {}

    public record EstadisticasServicios(
        BigDecimal diasPromedioReparacion,
        ServicioResumen masRapido, ServicioResumen masLento, ServicioResumen masAntiguoPendiente,
        BigDecimal repuestosPorServicio, BigDecimal porcentajeGarantia
    ) {}

    /* Una orden de servicio para el listado detallado */
    public record LineaServicio(
        LocalDateTime fechaIngreso, LocalDateTime fechaEntrega, String cliente, String scooter,
        String numeroSerie, String falla, String estado, String tecnico, boolean garantia
    ) {}
}
