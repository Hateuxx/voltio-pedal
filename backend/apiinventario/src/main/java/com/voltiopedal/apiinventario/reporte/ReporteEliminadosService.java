package com.voltiopedal.apiinventario.reporte;

import com.voltiopedal.apiinventario.auditoria.AccionAuditoria;
import com.voltiopedal.apiinventario.auditoria.RegistroAuditoria;
import com.voltiopedal.apiinventario.auditoria.RegistroAuditoriaRepository;
import com.voltiopedal.apiinventario.mercaderia.Mercaderia;
import com.voltiopedal.apiinventario.mercaderia.MercaderiaRepository;
import com.voltiopedal.apiinventario.proveedor.Proveedor;
import com.voltiopedal.apiinventario.proveedor.ProveedorRepository;
import com.voltiopedal.apiinventario.usuario.UsuarioRepository;
import com.voltiopedal.apiinventario.venta.Venta;
import com.voltiopedal.apiinventario.venta.VentaRepository;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.*;
import java.util.stream.Collectors;

/* Reporte de eliminados lógicos: bajas y reactivaciones, tomadas de la auditoría */
@Service
@Transactional(readOnly = true)
public class ReporteEliminadosService {
    private final RegistroAuditoriaRepository auditoriaRepository;
    private final UsuarioRepository usuarioRepository;
    private final MercaderiaRepository mercaderiaRepository;
    private final ProveedorRepository proveedorRepository;
    private final VentaRepository ventaRepository;

    public ReporteEliminadosService(RegistroAuditoriaRepository auditoriaRepository, UsuarioRepository usuarioRepository,
                                    MercaderiaRepository mercaderiaRepository, ProveedorRepository proveedorRepository,
                                    VentaRepository ventaRepository) {
        this.auditoriaRepository = auditoriaRepository;
        this.usuarioRepository = usuarioRepository;
        this.mercaderiaRepository = mercaderiaRepository;
        this.proveedorRepository = proveedorRepository;
        this.ventaRepository = ventaRepository;
    }

    /* Una fila del reporte: qué pasó, con qué registro, quién lo hizo y cómo está hoy */
    public record LineaEliminado(
        LocalDateTime fechaHora, String entidad, String codigo, String descripcion,
        String accion, String motivo, String usuario, String estadoActual, Integer stock
    ) {}

    public record Eliminados(
        LocalDate desde, LocalDate hasta,
        int totalRegistros, int bajas, int reactivaciones,
        int registrosDistintos, int reactivadosDespues, int bajasConStockPendiente,
        Map<String, Long> porEntidad,
        List<LineaEliminado> lineas
    ) {}

    public Eliminados eliminados(LocalDate desde, LocalDate hasta) {
        LocalDate fin = hasta != null ? hasta : LocalDate.now();
        LocalDate inicio = desde != null ? desde : fin.withDayOfMonth(1);
        LocalDateTime t0 = inicio.atStartOfDay();
        LocalDateTime t1 = fin.plusDays(1).atStartOfDay();

        /* Solo eliminados lógicos (bajas y reactivaciones) dentro del rango, los más recientes primero */
        List<RegistroAuditoria> registros = auditoriaRepository
                .findAll(Sort.by(Sort.Direction.DESC, "fechaHora", "idRegistroAuditoria")).stream()
                .filter(r -> r.getAccion() != AccionAuditoria.ELIMINACION_FISICA)
                .filter(r -> !r.getFechaHora().isBefore(t0) && r.getFechaHora().isBefore(t1))
                .toList();

        /* Para saber cómo está hoy cada registro afectado */
        Map<String, Mercaderia> productos = mercaderiaRepository.findAll().stream()
                .collect(Collectors.toMap(m -> m.getSku(), m -> m));
        Map<String, Proveedor> proveedores = proveedorRepository.findAll().stream()
                .collect(Collectors.toMap(p -> p.getRuc(), p -> p));
        Map<String, Venta> ventas = ventaRepository.findAll().stream()
                .collect(Collectors.toMap(v -> v.getNumeroComprobante(), v -> v));
        Map<Integer, String> usuarios = usuarioRepository.findAllById(
                        registros.stream().map(r -> r.getIdUsuario()).collect(Collectors.toSet())).stream()
                .collect(Collectors.toMap(u -> u.getIdUsuario(), u -> u.getNombres() + " " + u.getApellidos()));

        List<LineaEliminado> lineas = new ArrayList<>();
        for (RegistroAuditoria r : registros) {
            String descripcion = "(registro eliminado)";
            String estado = "Eliminado";
            Integer stock = null;
            switch (r.getEntidadAfectada()) {
                case "MERCADERIA" -> {
                    Mercaderia m = productos.get(r.getIdRegistro());
                    if (m != null) {
                        descripcion = m.getDescripcion();
                        estado = m.getActivo() ? "Activo" : "Inactivo";
                        stock = m.getStock();
                    }
                }
                case "PROVEEDOR" -> {
                    Proveedor p = proveedores.get(r.getIdRegistro());
                    if (p != null) {
                        descripcion = p.getRazonSocial();
                        estado = p.getActivo() ? "Activo" : "Inactivo";
                    }
                }
                case "VENTA" -> {
                    Venta v = ventas.get(r.getIdRegistro());
                    if (v != null) {
                        descripcion = "Venta por S/ " + v.getTotal();
                        estado = v.getActivo() ? "Activa" : "Anulada";
                    }
                }
                default -> descripcion = r.getEntidadAfectada();
            }
            lineas.add(new LineaEliminado(r.getFechaHora(), r.getEntidadAfectada(), r.getIdRegistro(), descripcion,
                    r.getAccion().name(), r.getMotivo(),
                    usuarios.getOrDefault(r.getIdUsuario(), "Usuario #" + r.getIdUsuario()), estado, stock));
        }

        /* Estadísticas del periodo (solo conteos) */
        int bajas = (int) lineas.stream().filter(l -> l.accion().equals("INACTIVACION")).count();
        int reactivaciones = (int) lineas.stream().filter(l -> l.accion().equals("REACTIVACION")).count();
        int distintos = (int) lineas.stream().map(l -> l.entidad() + ":" + l.codigo()).distinct().count();

        /* Tuvieron una baja en el periodo y hoy están activos otra vez */
        int reactivadosDespues = (int) lineas.stream()
                .filter(l -> l.accion().equals("INACTIVACION") && l.estadoActual().equals("Activo"))
                .map(l -> l.entidad() + ":" + l.codigo()).distinct().count();

        /* Productos dados de baja que siguen inactivos y todavía tienen unidades en stock */
        int conStockPendiente = (int) lineas.stream()
                .filter(l -> l.accion().equals("INACTIVACION") && l.estadoActual().equals("Inactivo")
                        && l.stock() != null && l.stock() > 0)
                .map(l -> l.entidad() + ":" + l.codigo()).distinct().count();

        Map<String, Long> porEntidad = lineas.stream()
                .collect(Collectors.groupingBy(l -> l.entidad(), TreeMap::new, Collectors.counting()));

        return new Eliminados(inicio, fin, lineas.size(), bajas, reactivaciones,
                distintos, reactivadosDespues, conStockPendiente, porEntidad, lineas);
    }
}