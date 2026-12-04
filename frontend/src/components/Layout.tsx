import { useState } from "react";
import { NavLink, Outlet, useNavigate } from "react-router-dom";
import type { RolUsuario } from "../features/auth/authApi";
import { cerrarSesion, obtenerUsuario } from "../features/auth/sesion";
import { MENU } from "../features/auth/permisos";

const ETIQUETA_ROL: Record<RolUsuario, string> = {
    ADMINISTRADOR: 'Administrador',
    OPERADOR_TIENDA: 'Operador de tienda',
    TECNICO: 'Técnico',
}

/* Cómo se agrupan las opciones en la barra lateral */
const GRUPOS: { titulo: string; rutas: string[] }[] = [
    { titulo: 'Catálogo', rutas: ['/proveedores', '/tipos-repuesto', '/mercaderia'] },
    { titulo: 'Almacén', rutas: ['/ingresos', '/conteos'] },
    { titulo: 'Ventas y servicio', rutas: ['/clientes', '/ventas', '/servicios'] },
    { titulo: 'Administración', rutas: ['/reportes', '/auditoria', '/usuarios'] },
]

function Layout() {
    const navigate = useNavigate()
    const usuario = obtenerUsuario()
    const [abierto, setAbierto] = useState(false)
    const opciones = MENU.filter(o => usuario && o.roles.includes(usuario.rol))

    /* Solo se muestran los grupos que tienen opciones para este rol */
    const grupos = GRUPOS
        .map(g => ({ titulo: g.titulo, opciones: opciones.filter(o => g.rutas.includes(o.ruta)) }))
        .filter(g => g.opciones.length > 0)
    const sinGrupo = opciones.filter(o => !GRUPOS.some(g => g.rutas.includes(o.ruta)))
    if (sinGrupo.length > 0) grupos.push({ titulo: 'Otros', opciones: sinGrupo })

    const nombreCompleto = usuario ? `${usuario.nombres} ${usuario.apellidos ?? ''}`.trim() : ''
    const iniciales = usuario
        ? [usuario.nombres, usuario.apellidos ?? ''].map(t => t.trim()[0] ?? '').join('').toUpperCase()
        : ''

    function salir() {
        cerrarSesion()
        navigate('/login', { replace: true })
    }

    return (
        <div className="vp-app">
            <aside className={`vp-sidebar d-print-none ${abierto ? 'abierto' : ''}`}>
                <NavLink to="/inicio" className="vp-marca" onClick={() => setAbierto(false)}>
                    VOLTIO <span>&amp;</span> PEDAL
                </NavLink>

                {usuario && (
                    <div className="vp-perfil">
                        <div className="vp-avatar">{iniciales}</div>
                        <div>
                            <div className="vp-perfil-nombre">{nombreCompleto}</div>
                            <div className="vp-perfil-rol">{ETIQUETA_ROL[usuario.rol] ?? usuario.rol}</div>
                        </div>
                    </div>
                )}

                <nav className="vp-menu">
                    <NavLink to="/inicio" className="vp-enlace" onClick={() => setAbierto(false)}>Inicio</NavLink>
                    {grupos.map(g => (
                        <div key={g.titulo}>
                            <div className="vp-grupo">{g.titulo}</div>
                            {g.opciones.map(o => (
                                <NavLink key={o.ruta} to={o.ruta} className="vp-enlace" onClick={() => setAbierto(false)}>{o.texto}</NavLink>
                            ))}
                        </div>
                    ))}
                </nav>

                <button className="vp-salir" onClick={salir}>Cerrar sesión</button>
            </aside>

            {abierto && <div className="vp-fondo-menu d-print-none" onClick={() => setAbierto(false)} />}

            <div className="vp-contenido">
                <header className="vp-topbar d-lg-none d-print-none">
                    <button className="vp-hamburguesa" aria-label="Abrir menú" onClick={() => setAbierto(true)}>☰</button>
                    <strong>Voltio &amp; Pedal</strong>
                </header>

                <main className="vp-main">
                    <Outlet />
                </main>

                <footer className="vp-footer d-print-none">
                    <span>© 2026 Voltio &amp; Pedal</span>
                    <span>Sistema de control de inventario · Scooters, repuestos y accesorios</span>
                </footer>
            </div>
        </div>
    )
}

export default Layout