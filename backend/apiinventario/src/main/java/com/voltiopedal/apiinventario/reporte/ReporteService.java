package com.voltiopedal.apiinventario.reporte;

import com.voltiopedal.apiinventario.inventario.MovimientoInventario;
import com.voltiopedal.apiinventario.inventario.MovimientoInventarioRepository;
import com.voltiopedal.apiinventario.inventario.TipoMovimiento;
import com.voltiopedal.apiinventario.mercaderia.Accesorio;
import com.voltiopedal.apiinventario.mercaderia.Mercaderia;
import com.voltiopedal.apiinventario.mercaderia.MercaderiaRepository;
import com.voltiopedal.apiinventario.mercaderia.Scooter;
import com.voltiopedal.apiinventario.servicio.EstadoServicio;
import com.voltiopedal.apiinventario.servicio.ServicioTecnico;
import com.voltiopedal.apiinventario.servicio.ServicioTecnicoRepository;
import com.voltiopedal.apiinventario.usuario.UsuarioRepository;
import com.voltiopedal.apiinventario.venta.DetalleVenta;
import com.voltiopedal.apiinventario.venta.Venta;
import com.voltiopedal.apiinventario.venta.VentaRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.data.domain.Sort;
import com.voltiopedal.apiinventario.cliente.Cliente;
import java.time.Duration;
import java.util.stream.IntStream;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.*;
import java.util.stream.Collectors;

/* Solo lectura: todos los cálculos de dinero con BigDecimal */
@Service
@Transactional(readOnly = true)
public class ReporteService {
        private final MercaderiaRepository mercaderiaRepository;
        private final VentaRepository ventaRepository;
        private final MovimientoInventarioRepository movimientoRepository;
        private final ServicioTecnicoRepository servicioRepository;
        private final UsuarioRepository usuarioRepository;

        public ReporteService(MercaderiaRepository mercaderiaRepository, VentaRepository ventaRepository,
                        MovimientoInventarioRepository movimientoRepository,
                        ServicioTecnicoRepository servicioRepository, UsuarioRepository usuarioRepository) {
                this.mercaderiaRepository = mercaderiaRepository;
                this.ventaRepository = ventaRepository;
                this.movimientoRepository = movimientoRepository;
                this.servicioRepository = servicioRepository;
                this.usuarioRepository = usuarioRepository;
        }

        /*
         * ==============================
         * INVENTARIO VALORIZADO
         * ==============================
         */

        public ReporteResponses.Inventario inventario() {
                List<ReporteResponses.LineaInventario> lineas = mercaderiaRepository
                                .findByActivoTrueOrderByDescripcionAsc().stream()
                                .map(m -> {
                                        BigDecimal stock = BigDecimal.valueOf(m.getStock());
                                        return new ReporteResponses.LineaInventario(
                                                        m.getSku(), m.getDescripcion(), tipoDe(m),
                                                        m.getProveedor().getRazonSocial(),
                                                        m.getStock(), m.getStockMinimo(), m.getPrecioCosto(),
                                                        m.getPrecioVenta(),
                                                        m.getPrecioCosto().multiply(stock).setScale(2,
                                                                        RoundingMode.HALF_UP),
                                                        m.getPrecioVenta().multiply(stock).setScale(2,
                                                                        RoundingMode.HALF_UP),
                                                        m.getStock() <= m.getStockMinimo());
                                })
                                .toList();

                return new ReporteResponses.Inventario(
                                LocalDateTime.now(),
                                lineas.size(),
                                lineas.stream().mapToInt(l -> l.stock()).sum(),
                                (int) lineas.stream().filter(l -> l.bajoMinimo()).count(),
                                sumar(lineas.stream().map(l -> l.valorCosto()).toList()),
                                sumar(lineas.stream().map(l -> l.valorVenta()).toList()),
                                lineas);
        }

        /*
         * ==============================
         * VENTAS Y UTILIDAD
         * ==============================
         */

        public ReporteResponses.Ventas ventas(LocalDate desde, LocalDate hasta) {
                LocalDate fin = hasta != null ? hasta : LocalDate.now();
                LocalDate inicio = desde != null ? desde : fin.withDayOfMonth(1);
                List<Venta> todas = ventaRepository.buscarPorRango(inicio.atStartOfDay(),
                                fin.plusDays(1).atStartOfDay());
                List<Venta> activas = todas.stream().filter(v -> v.getActivo()).toList();

                BigDecimal vendido = BigDecimal.ZERO;
                BigDecimal costo = BigDecimal.ZERO;
                Map<String, Object[]> porProducto = new LinkedHashMap<>(); /*
                                                                            * sku -> [descripcion, cantidad, importe,
                                                                            * utilidad]
                                                                            */
                for (Venta v : activas) {
                        for (DetalleVenta d : v.getDetalles()) {
                                BigDecimal cant = BigDecimal.valueOf(d.getCantidad());
                                BigDecimal importe = d.getPrecioUnitario().multiply(cant);
                                BigDecimal costoLinea = d.getCostoUnitario().multiply(cant);
                                vendido = vendido.add(importe);
                                costo = costo.add(costoLinea);

                                Object[] acc = porProducto.computeIfAbsent(d.getMercaderia().getSku(),
                                                k -> new Object[] { d.getMercaderia().getDescripcion(), 0,
                                                                BigDecimal.ZERO, BigDecimal.ZERO });
                                acc[1] = (Integer) acc[1] + d.getCantidad();
                                acc[2] = ((BigDecimal) acc[2]).add(importe);
                                acc[3] = ((BigDecimal) acc[3]).add(importe.subtract(costoLinea));
                        }
                }

                List<ReporteResponses.ProductoVendido> productos = porProducto.entrySet().stream()
                                .map(e -> new ReporteResponses.ProductoVendido(e.getKey(), (String) e.getValue()[0],
                                                (Integer) e.getValue()[1],
                                                dinero((BigDecimal) e.getValue()[2]),
                                                dinero((BigDecimal) e.getValue()[3])))
                                .sorted(Comparator.comparing((ReporteResponses.ProductoVendido p) -> p.importe())
                                                .reversed())
                                .toList();

                List<ReporteResponses.VentaDia> porDia = activas.stream()
                                .collect(Collectors.groupingBy(v -> v.getFechaHora().toLocalDate(), TreeMap::new,
                                                Collectors.toList()))
                                .entrySet().stream()
                                .map(e -> new ReporteResponses.VentaDia(e.getKey(), e.getValue().size(),
                                                sumar(e.getValue().stream().map(v -> v.getTotal()).toList())))
                                .toList();

                BigDecimal utilidad = vendido.subtract(costo);
                BigDecimal margen = vendido.signum() == 0 ? BigDecimal.ZERO
                                : utilidad.multiply(BigDecimal.valueOf(100)).divide(vendido, 1, RoundingMode.HALF_UP);

                /* Máximos, mínimos y promedios del periodo */
                List<ReporteResponses.VentaResumen> resumenes = activas.stream()
                                .map(v -> new ReporteResponses.VentaResumen(v.getNumeroComprobante(), v.getFechaHora(),
                                                nombreCliente(v.getCliente()),
                                                v.getDetalles().stream().mapToInt(d -> d.getCantidad()).sum(),
                                                v.getTotal()))
                                .toList();
                ReporteResponses.EstadisticasVentas estadisticas = null;
                if (!resumenes.isEmpty()) {
                        BigDecimal cantVentas = BigDecimal.valueOf(resumenes.size());
                        int unidades = resumenes.stream().mapToInt(r -> r.unidades()).sum();
                        estadisticas = new ReporteResponses.EstadisticasVentas(
                                        resumenes.stream()
                                                        .max(Comparator.comparing(
                                                                        (ReporteResponses.VentaResumen r) -> r.total()))
                                                        .get(),
                                        resumenes.stream()
                                                        .min(Comparator.comparing(
                                                                        (ReporteResponses.VentaResumen r) -> r.total()))
                                                        .get(),
                                        resumenes.stream().max(Comparator.comparingInt(
                                                        (ReporteResponses.VentaResumen r) -> r.unidades())).get(),
                                        dinero(vendido.divide(cantVentas, 2, RoundingMode.HALF_UP)),
                                        BigDecimal.valueOf(unidades).divide(cantVentas, 1, RoundingMode.HALF_UP),
                                        dinero(vendido.divide(BigDecimal.valueOf(porDia.size()), 2,
                                                        RoundingMode.HALF_UP)),
                                        porDia.stream().max(Comparator
                                                        .comparing((ReporteResponses.VentaDia d) -> d.total())).get(),
                                        porDia.stream().min(Comparator
                                                        .comparing((ReporteResponses.VentaDia d) -> d.total())).get(),
                                        productos.stream().max(Comparator.comparingInt(
                                                        (ReporteResponses.ProductoVendido p) -> p.cantidad())).get(),
                                        productos.stream().min(Comparator.comparingInt(
                                                        (ReporteResponses.ProductoVendido p) -> p.cantidad())).get(),
                                        productos.stream().max(Comparator.comparing(
                                                        (ReporteResponses.ProductoVendido p) -> p.utilidad())).get(),
                                        productos.stream().min(Comparator.comparing(
                                                        (ReporteResponses.ProductoVendido p) -> p.utilidad())).get());
                }

                return new ReporteResponses.Ventas(inicio, fin, activas.size(), todas.size() - activas.size(),
                                dinero(vendido), dinero(costo), dinero(utilidad), margen, productos, porDia,
                                estadisticas);
        }

        /*
         * ==============================
         * MOVIMIENTOS DEL ALMACÉN
         * ==============================
         */

        public List<ReporteResponses.Movimiento> movimientos(LocalDate desde, LocalDate hasta, TipoMovimiento tipo) {
                LocalDate fin = hasta != null ? hasta : LocalDate.now();
                LocalDate inicio = desde != null ? desde : fin.minusDays(30);
                List<MovimientoInventario> movs = movimientoRepository.buscarPorRango(
                                inicio.atStartOfDay(), fin.plusDays(1).atStartOfDay(), tipo);
                Map<Integer, String> nombres = nombresDe(
                                movs.stream().map(m -> m.getIdUsuario()).collect(Collectors.toSet()));
                Set<Integer> idsVenta = movs.stream().map(m -> m.getIdVenta()).filter(id -> id != null)
                                .collect(Collectors.toSet());
                Map<Integer, String> comprobantes = ventaRepository.findAllById(idsVenta).stream()
                                .collect(Collectors.toMap(v -> v.getIdVenta(), v -> v.getNumeroComprobante()));

                return movs.stream()
                                .map(m -> new ReporteResponses.Movimiento(
                                                m.getFechaHora(), m.getTipo().name(), m.getTipo().esEntrada(),
                                                m.getMercaderia().getSku(), m.getMercaderia().getDescripcion(),
                                                m.getCantidad(), m.getStockAnterior(), m.getStockResultante(),
                                                nombres.getOrDefault(m.getIdUsuario(), "Usuario #" + m.getIdUsuario()),
                                                origenDe(m, comprobantes), m.getObservacion()))
                                .toList();
        }

        /*
         * ==============================
         * SERVICIO TÉCNICO
         * ==============================
         */

        public ReporteResponses.Servicios servicios(LocalDate desde, LocalDate hasta) {
                LocalDate fin = hasta != null ? hasta : LocalDate.now();
                LocalDate inicio = desde != null ? desde : fin.withDayOfMonth(1);
                List<ServicioTecnico> servicios = servicioRepository.buscarPorRango(inicio.atStartOfDay(),
                                fin.plusDays(1).atStartOfDay());

                Map<String, Long> porEstado = new LinkedHashMap<>();
                for (EstadoServicio e : EstadoServicio.values()) {
                        porEstado.put(e.name(), servicios.stream().filter(s -> s.getEstado() == e).count());
                }

                Map<Integer, String> nombres = nombresDe(servicios.stream().map(s -> s.getIdTecnico())
                                .filter(Objects::nonNull).collect(Collectors.toSet()));
                List<ReporteResponses.ServiciosTecnico> porTecnico = servicios.stream()
                                .collect(Collectors.groupingBy(s -> s.getIdTecnico() == null ? -1 : s.getIdTecnico()))
                                .entrySet().stream()
                                .map(e -> new ReporteResponses.ServiciosTecnico(
                                                e.getKey() == -1 ? "Sin asignar"
                                                                : nombres.getOrDefault(e.getKey(),
                                                                                "Usuario #" + e.getKey()),
                                                e.getValue().size(),
                                                e.getValue().stream()
                                                                .filter(s -> s.getEstado() == EstadoServicio.ENTREGADO)
                                                                .count()))
                                .sorted(Comparator.comparing((ReporteResponses.ServiciosTecnico t) -> t.asignados())
                                                .reversed())
                                .toList();

                Map<String, Object[]> porRepuesto = new LinkedHashMap<>();
                BigDecimal importe = BigDecimal.ZERO;
                BigDecimal cobrado = BigDecimal.ZERO;
                for (ServicioTecnico s : servicios) {
                        for (var d : s.getRepuestos()) {
                                BigDecimal sub = d.getPrecioUnitario().multiply(BigDecimal.valueOf(d.getCantidad()));
                                importe = importe.add(sub);
                                if (!Boolean.TRUE.equals(s.getCubiertoPorGarantia())) {
                                        cobrado = cobrado.add(sub);
                                }
                                Object[] acc = porRepuesto.computeIfAbsent(d.getRepuesto().getSku(),
                                                k -> new Object[] { d.getRepuesto().getDescripcion(), 0,
                                                                BigDecimal.ZERO });
                                acc[1] = (Integer) acc[1] + d.getCantidad();
                                acc[2] = ((BigDecimal) acc[2]).add(sub);
                        }
                }
                List<ReporteResponses.RepuestoConsumido> repuestos = porRepuesto.entrySet().stream()
                                .map(e -> new ReporteResponses.RepuestoConsumido(e.getKey(), (String) e.getValue()[0],
                                                (Integer) e.getValue()[1], dinero((BigDecimal) e.getValue()[2])))
                                .sorted(Comparator.comparing((ReporteResponses.RepuestoConsumido r) -> r.cantidad())
                                                .reversed())
                                .toList();

                /* Máximos, mínimos y promedios del periodo */
                ReporteResponses.EstadisticasServicios estadisticas = null;
                if (!servicios.isEmpty()) {
                        List<ServicioTecnico> entregados = servicios.stream()
                                        .filter(s -> s.getEstado() == EstadoServicio.ENTREGADO
                                                        && s.getFechaEntrega() != null)
                                        .toList();
                        Comparator<ServicioTecnico> porDuracion = Comparator.comparing(
                                        (ServicioTecnico s) -> Duration.between(s.getFechaIngreso(),
                                                        s.getFechaEntrega()));

                        BigDecimal diasPromedio = null;
                        if (!entregados.isEmpty()) {
                                long minutos = entregados.stream()
                                                .mapToLong(s -> Duration
                                                                .between(s.getFechaIngreso(), s.getFechaEntrega())
                                                                .toMinutes())
                                                .sum();
                                diasPromedio = BigDecimal.valueOf(minutos)
                                                .divide(BigDecimal.valueOf(1440L * entregados.size()), 1,
                                                                RoundingMode.HALF_UP);
                        }
                        ServicioTecnico masAntiguo = servicios.stream()
                                        .filter(s -> s.getEstado() != EstadoServicio.ENTREGADO)
                                        .min(Comparator.comparing((ServicioTecnico s) -> s.getFechaIngreso()))
                                        .orElse(null);
                        int unidades = servicios.stream().flatMap(s -> s.getRepuestos().stream())
                                        .mapToInt(d -> d.getCantidad()).sum();
                        BigDecimal totalServicios = BigDecimal.valueOf(servicios.size());
                        long conGarantia = servicios.stream()
                                        .filter(s -> Boolean.TRUE.equals(s.getCubiertoPorGarantia())).count();

                        estadisticas = new ReporteResponses.EstadisticasServicios(
                                        diasPromedio,
                                        resumenServicio(entregados.stream().min(porDuracion).orElse(null), true),
                                        resumenServicio(entregados.stream().max(porDuracion).orElse(null), true),
                                        resumenServicio(masAntiguo, false),
                                        BigDecimal.valueOf(unidades).divide(totalServicios, 1, RoundingMode.HALF_UP),
                                        BigDecimal.valueOf(conGarantia).multiply(BigDecimal.valueOf(100))
                                                        .divide(totalServicios, 1, RoundingMode.HALF_UP));
                }

                /* Listado detallado de las órdenes, de la más antigua a la más reciente */
                List<ReporteResponses.LineaServicio> lineas = servicios.stream()
                                .sorted(Comparator.comparing((ServicioTecnico s) -> s.getFechaIngreso()))
                                .map(s -> new ReporteResponses.LineaServicio(
                                                s.getFechaIngreso(), s.getFechaEntrega(), nombreCliente(s.getCliente()),
                                                s.getScooter().getSku() + " - " + s.getScooter().getDescripcion(),
                                                s.getNumeroSerie(), s.getFallaReportada(), s.getEstado().name(),
                                                s.getIdTecnico() == null ? "Sin asignar"
                                                                : nombres.getOrDefault(s.getIdTecnico(),
                                                                                "Usuario #" + s.getIdTecnico()),
                                                Boolean.TRUE.equals(s.getCubiertoPorGarantia())))
                                .toList();

                return new ReporteResponses.Servicios(inicio, fin, servicios.size(),
                                (int) servicios.stream().filter(s -> s.getEstado() == EstadoServicio.ENTREGADO).count(),
                                (int) servicios.stream().filter(s -> Boolean.TRUE.equals(s.getCubiertoPorGarantia()))
                                                .count(),
                                porEstado, porTecnico, repuestos, dinero(importe), dinero(cobrado), estadisticas,
                                lineas);
        }

        /*
         * ==============================
         * ESTADÍSTICAS DE MOVIMIENTOS
         * ==============================
         */

        public ReporteResponses.ResumenMovimientos resumenMovimientos(LocalDate desde, LocalDate hasta,
                        TipoMovimiento tipo) {
                LocalDate fin = hasta != null ? hasta : LocalDate.now();
                LocalDate inicio = desde != null ? desde : fin.minusDays(30);
                List<ReporteResponses.Movimiento> movs = movimientos(inicio, fin, tipo);

                int unidadesEntradas = movs.stream().filter(m -> m.entrada()).mapToInt(m -> m.cantidad()).sum();
                int unidadesSalidas = movs.stream().filter(m -> !m.entrada()).mapToInt(m -> m.cantidad()).sum();
                long dias = Math.max(1, fin.toEpochDay() - inicio.toEpochDay() + 1);

                /*
                 * Cantidad más grande y más pequeña de un movimiento; se devuelven todos los
                 * que empaten
                 */
                int cantidadMayor = movs.stream().mapToInt(m -> m.cantidad()).max().orElse(0);
                int cantidadMenor = movs.stream().mapToInt(m -> m.cantidad()).min().orElse(0);

                return new ReporteResponses.ResumenMovimientos(inicio, fin, movs.size(), unidadesEntradas,
                                unidadesSalidas,
                                BigDecimal.valueOf(unidadesSalidas).divide(BigDecimal.valueOf(dias), 2,
                                                RoundingMode.HALF_UP),
                                movs.isEmpty() ? BigDecimal.ZERO
                                                : BigDecimal.valueOf(unidadesEntradas + unidadesSalidas)
                                                                .divide(BigDecimal.valueOf(movs.size()), 1,
                                                                                RoundingMode.HALF_UP),
                                movs.stream().filter(m -> m.cantidad() == cantidadMayor).toList(),
                                movs.stream().filter(m -> m.cantidad() == cantidadMenor).toList(),
                                productosMovidos(movs, false, true), productosMovidos(movs, false, false),
                                productosMovidos(movs, true, true),
                                movs.stream().collect(Collectors.groupingBy(m -> m.tipo(), TreeMap::new,
                                                Collectors.counting())));
        }

        /*
         * ==============================
         * STOCK POR RANGO
         * ==============================
         */

        public ReporteResponses.Stock stock(LocalDate desde, LocalDate hasta) {
                LocalDate fin = hasta != null ? hasta : LocalDate.now();
                LocalDate inicio = desde != null ? desde : fin.withDayOfMonth(1);
                LocalDateTime t0 = inicio.atStartOfDay();
                LocalDateTime t1 = fin.plusDays(1).atStartOfDay();
                boolean llegaHoy = !fin.isBefore(LocalDate.now());

                /* Todo el kardex en orden cronológico, agrupado por producto */
                Map<Integer, List<MovimientoInventario>> kardex = movimientoRepository
                                .findAll(Sort.by("fechaHora", "idMovimiento")).stream()
                                .collect(Collectors.groupingBy(m -> m.getMercaderia().getIdMercaderia()));

                List<ReporteResponses.LineaStock> lineas = new ArrayList<>();
                for (Mercaderia m : mercaderiaRepository.findByActivoTrueOrderByDescripcionAsc()) {
                        List<MovimientoInventario> movs = kardex.getOrDefault(m.getIdMercaderia(), List.of());

                        int inicial = stockEn(movs, t0, m);
                        int finalStock = stockEn(movs, t1, m);
                        int entradas = 0;
                        int salidas = 0;
                        for (MovimientoInventario mov : movs) {
                                if (mov.getFechaHora().isBefore(t0) || !mov.getFechaHora().isBefore(t1))
                                        continue;
                                if (mov.getTipo().esEntrada())
                                        entradas += mov.getCantidad();
                                else
                                        salidas += mov.getCantidad();
                        }

                        /*
                         * Descuadre: lo que debería quedar (inicial + entradas - salidas) contra lo que
                         * realmente hay.
                         * Si el rango llega hasta hoy se compara con el stock actual del producto.
                         */
                        int esperado = inicial + entradas - salidas;
                        int descuadre = esperado - (llegaHoy ? m.getStock() : finalStock);

                        String estado = finalStock <= 0 ? "AGOTADO"
                                        : finalStock <= m.getStockMinimo() ? "BAJO_MINIMO" : "NORMAL";

                        lineas.add(new ReporteResponses.LineaStock(m.getSku(), m.getDescripcion(), tipoDe(m),
                                        inicial, entradas, salidas, finalStock, m.getStockMinimo(), estado, descuadre));
                }
                lineas.sort(Comparator.comparing(ReporteResponses.LineaStock::tipo)
                                .thenComparing(ReporteResponses.LineaStock::sku));

                ReporteResponses.ProductoCaida mayorCaida = lineas.stream()
                                .filter(l -> l.inicial() - l.finalStock() > 0)
                                .max(Comparator.comparingInt(l -> l.inicial() - l.finalStock()))
                                .map(l -> new ReporteResponses.ProductoCaida(l.sku(), l.descripcion(),
                                                l.inicial() - l.finalStock()))
                                .orElse(null);

                return new ReporteResponses.Stock(inicio, fin, llegaHoy,
                                lineas.size(),
                                (int) lineas.stream().filter(l -> l.estado().equals("AGOTADO")).count(),
                                (int) lineas.stream().filter(l -> l.estado().equals("BAJO_MINIMO")).count(),
                                (int) lineas.stream().filter(l -> l.estado().equals("NORMAL")).count(),
                                (int) lineas.stream().filter(l -> l.descuadre() != 0).count(),
                                lineas.stream().mapToInt(l -> l.entradas()).sum(),
                                lineas.stream().mapToInt(l -> l.salidas()).sum(),
                                mayorCaida, lineas);
        }

        /*
         * ==============================
         * MÉTODOS AUXILIARES
         * ==============================
         */

        /* Stock de un producto justo antes de 'momento', según el kardex */
        private int stockEn(List<MovimientoInventario> movs, LocalDateTime momento, Mercaderia m) {
                if (movs.isEmpty())
                        return m.getStock(); /* sin kardex no hay historial: se usa el stock actual */
                int stock = movs.get(0).getStockAnterior(); /* stock antes del primer movimiento */
                for (MovimientoInventario mov : movs) {
                        if (!mov.getFechaHora().isBefore(momento))
                                break;
                        stock = mov.getStockResultante();
                }
                return stock;
        }

        /* Nombre para mostrar de un cliente; las ventas "al paso" no tienen cliente */
        private String nombreCliente(Cliente c) {
                if (c == null)
                        return "Venta al paso";
                return c.getApellidos() == null ? c.getNombres() : c.getNombres() + " " + c.getApellidos();
        }

        /*
         * Producto con más (o menos) unidades de entrada o de salida en los movimientos
         * dados
         */
        /*
         * Productos con más (o menos) unidades de entrada o de salida; si hay empate,
         * devuelve todos
         */
        private List<ReporteResponses.ProductoMovido> productosMovidos(List<ReporteResponses.Movimiento> movs,
                        boolean entrada, boolean mayor) {
                Map<String, ReporteResponses.ProductoMovido> acumulado = new LinkedHashMap<>();
                for (ReporteResponses.Movimiento m : movs) {
                        if (m.entrada() != entrada)
                                continue;
                        acumulado.merge(m.sku(),
                                        new ReporteResponses.ProductoMovido(m.sku(), m.descripcion(), m.cantidad()),
                                        (a, b) -> new ReporteResponses.ProductoMovido(a.sku(), a.descripcion(),
                                                        a.unidades() + b.unidades()));
                }
                if (acumulado.isEmpty())
                        return List.of();
                IntStream unidades = acumulado.values().stream().mapToInt(p -> p.unidades());
                int objetivo = mayor ? unidades.max().getAsInt() : unidades.min().getAsInt();
                return acumulado.values().stream().filter(p -> p.unidades() == objetivo).toList();
        }

        /*
         * Un servicio resumido con sus días en taller (entregado: hasta la entrega;
         * pendiente: hasta hoy)
         */
        private ReporteResponses.ServicioResumen resumenServicio(ServicioTecnico s, boolean entregado) {
                if (s == null)
                        return null;
                LocalDateTime hasta = entregado ? s.getFechaEntrega() : LocalDateTime.now();
                BigDecimal dias = BigDecimal.valueOf(Duration.between(s.getFechaIngreso(), hasta).toMinutes())
                                .divide(BigDecimal.valueOf(1440), 1, RoundingMode.HALF_UP);
                return new ReporteResponses.ServicioResumen(s.getIdServicioTecnico(), s.getNumeroSerie(),
                                nombreCliente(s.getCliente()), s.getScooter().getDescripcion(), dias);
        }

        private String tipoDe(Mercaderia m) {
                if (m instanceof Scooter)
                        return "SCOOTER";
                if (m instanceof Accesorio)
                        return "ACCESORIO";
                return "REPUESTO";
        }

        private String origenDe(MovimientoInventario m, Map<Integer, String> comprobantes) {
                if (m.getIdIngreso() != null)
                        return "Ingreso #" + m.getIdIngreso();
                if (m.getIdVenta() != null)
                        return "Venta " + comprobantes.getOrDefault(m.getIdVenta(), "#" + m.getIdVenta());
                if (m.getIdServicioTecnico() != null)
                        return "Servicio técnico #" + m.getIdServicioTecnico();
                if (m.getIdConteo() != null)
                        return "Conteo #" + m.getIdConteo();
                return "Ajuste manual";
        }

        private Map<Integer, String> nombresDe(Set<Integer> ids) {
                return usuarioRepository.findAllById(ids).stream()
                                .collect(Collectors.toMap(u -> u.getIdUsuario(),
                                                u -> u.getNombres() + " " + u.getApellidos()));
        }

        private BigDecimal sumar(List<BigDecimal> valores) {
                return dinero(valores.stream().reduce(BigDecimal.ZERO, (a, b) -> a.add(b)));
        }

        private BigDecimal dinero(BigDecimal valor) {
                return valor.setScale(2, RoundingMode.HALF_UP);
        }
}
