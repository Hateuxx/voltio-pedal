import { useEffect, useMemo, useState } from 'react'
import { Link, useLocation } from 'react-router-dom'
import { mensajeDeError } from '../../api/cliente'
import DialogoConfirmar, { type AccionConfirmable } from '../../components/DialogoConfirmar'
import type { RolUsuario } from '../auth/authApi'
import { desactivarUsuario, ETIQUETA_ROL, listarUsuarios, reactivarUsuario, type Usuario } from './usuariosApi'

const COLOR_ROL: Record<RolUsuario, string> = {
    ADMINISTRADOR: 'text-bg-dark',
    OPERADOR_TIENDA: 'text-bg-info',
    TECNICO: 'text-bg-secondary',
}

function UsuariosPage() {
    const [usuarios, setUsuarios] = useState<Usuario[]>([])
    const [cargando, setCargando] = useState(true)
    const [error, setError] = useState<string | null>(null)
    const [recargar, setRecargar] = useState(0)
    const [pendiente, setPendiente] = useState<AccionConfirmable | null>(null)
    const [busqueda, setBusqueda] = useState('')
    const [rol, setRol] = useState('')
    const [estado, setEstado] = useState('')
    /* Aviso que deja el formulario al crear un usuario */
    const creado = (useLocation().state as { creado?: string } | null)?.creado

    useEffect(() => {
        let vigente = true
        listarUsuarios()
            .then(lista => { if (vigente) { setUsuarios(lista); setError(null) } })
            .catch(err => { if (vigente) setError(mensajeDeError(err)) })
            .finally(() => { if (vigente) setCargando(false) })
        return () => { vigente = false }
    }, [recargar])

    /* Filtros del lado del navegador: nombre o documento, rol y estado */
    const visibles = useMemo(() => {
        const texto = busqueda.trim().toLowerCase()
        return usuarios.filter(u =>
            (texto === '' || `${u.nombres} ${u.apellidos} ${u.numeroDocumento}`.toLowerCase().includes(texto)) &&
            (rol === '' || u.rol === rol) &&
            (estado === '' || (estado === 'ACTIVOS') === u.activo))
    }, [usuarios, busqueda, rol, estado])

    function confirmar(accion: AccionConfirmable) {
        setPendiente({ ...accion, ejecutar: async () => { await accion.ejecutar(); setRecargar(n => n + 1) } })
    }

    function desactivar(u: Usuario) {
        confirmar({
            titulo: 'Desactivar usuario', textoBoton: 'Desactivar', peligro: true,
            mensaje: `${u.nombres} ${u.apellidos} ya no podrá iniciar sesión. Podrás reactivarlo después.`,
            ejecutar: () => desactivarUsuario(u.idUsuario),
        })
    }

    function reactivar(u: Usuario) {
        confirmar({
            titulo: 'Reactivar usuario', textoBoton: 'Reactivar',
            mensaje: `${u.nombres} ${u.apellidos} podrá volver a iniciar sesión.`,
            ejecutar: () => reactivarUsuario(u.idUsuario),
        })
    }

    return (
        <>
            {pendiente && <DialogoConfirmar accion={pendiente} onCerrar={() => setPendiente(null)} />}

            <div className="d-flex justify-content-between align-items-center mb-4">
                <h1 className="h3 mb-0">Usuarios</h1>
                <Link to="/usuarios/nuevo" className="btn btn-primary">Nuevo usuario</Link>
            </div>

            {creado && <div className="alert alert-success">Se creó la cuenta de {creado}. Entrégale su contraseña inicial y su respuesta de seguridad.</div>}

            <div className="row g-2 mb-3">
                <div className="col-md-5">
                    <input className="form-control" placeholder="Buscar por nombre o documento"
                        value={busqueda} onChange={e => setBusqueda(e.target.value)} />
                </div>
                <div className="col-md-3">
                    <select className="form-select" value={rol} onChange={e => setRol(e.target.value)}>
                        <option value="">Todos los roles</option>
                        {(Object.keys(ETIQUETA_ROL) as RolUsuario[]).map(r => <option key={r} value={r}>{ETIQUETA_ROL[r]}</option>)}
                    </select>
                </div>
                <div className="col-md-3">
                    <select className="form-select" value={estado} onChange={e => setEstado(e.target.value)}>
                        <option value="">Activos e inactivos</option>
                        <option value="ACTIVOS">Solo activos</option>
                        <option value="INACTIVOS">Solo inactivos</option>
                    </select>
                </div>
            </div>

            {cargando && <p className="text-muted">Cargando usuarios...</p>}
            {error && <div className="alert alert-danger">{error}</div>}

            {!cargando && !error && (
                <div className="card">
                    <table className="table table-hover align-middle mb-0">
                        <thead className="table-light">
                            <tr>
                                <th>Documento</th>
                                <th>Nombre</th>
                                <th>Rol</th>
                                <th>Estado</th>
                                <th className="text-end">Acciones</th>
                            </tr>
                        </thead>
                        <tbody>
                            {visibles.length === 0 && (
                                <tr><td colSpan={5} className="text-center text-muted">No hay usuarios que coincidan.</td></tr>
                            )}
                            {visibles.map(u => (
                                <tr key={u.idUsuario}>
                                    <td className="text-nowrap">{u.tipoDocumento} {u.numeroDocumento}</td>
                                    <td>{u.nombres} {u.apellidos}</td>
                                    <td><span className={`badge ${COLOR_ROL[u.rol]}`}>{ETIQUETA_ROL[u.rol]}</span></td>
                                    <td>
                                        <span className={`badge ${u.activo ? 'text-bg-success' : 'text-bg-secondary'}`}>
                                            {u.activo ? 'Activo' : 'Inactivo'}
                                        </span>
                                    </td>
                                    <td className="text-end text-nowrap">
                                        {u.activo
                                            ? <button className="btn btn-sm btn-outline-danger" onClick={() => desactivar(u)}>Desactivar</button>
                                            : <button className="btn btn-sm btn-outline-success" onClick={() => reactivar(u)}>Reactivar</button>}
                                    </td>
                                </tr>
                            ))}
                        </tbody>
                    </table>
                </div>
            )}
            {!cargando && !error && <p className="small text-muted mt-2">{visibles.length} de {usuarios.length} usuario(s)</p>}
        </>
    )
}

export default UsuariosPage