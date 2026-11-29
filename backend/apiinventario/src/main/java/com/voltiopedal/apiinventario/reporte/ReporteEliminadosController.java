package com.voltiopedal.apiinventario.reporte;

import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.time.LocalDate;

@RestController
@RequestMapping("/api/reportes/eliminados")
public class ReporteEliminadosController {
    private final ReporteEliminadosService reporteEliminadosService;

    public ReporteEliminadosController(ReporteEliminadosService reporteEliminadosService) {
        this.reporteEliminadosService = reporteEliminadosService;
    }

    /*
     * Bajas, reactivaciones y eliminaciones del periodo (por defecto, el mes
     * actual)
     */
    @GetMapping
    public ReporteEliminadosService.Eliminados eliminados(
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate desde,
            @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE) LocalDate hasta) {
        return reporteEliminadosService.eliminados(desde, hasta);
    }
}