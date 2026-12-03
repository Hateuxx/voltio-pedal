import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ErrorApi } from '../../api/cliente'
import { login, type LoginRequest } from './authApi'
import { guardarSesion } from './sesion'

type TipoDocumento = LoginRequest['tipoDocumento']

const DOCUMENTOS: { valor: TipoDocumento; texto: string; ayuda: string }[] = [
    { valor: 'DNI', texto: 'DNI', ayuda: '8 dígitos' },
    { valor: 'CE', texto: 'Carné de extranjería', ayuda: 'Número de carné' },
    { valor: 'PASAPORTE', texto: 'Pasaporte', ayuda: 'Número de pasaporte' },
]

function LoginPage() {
    const [tipoDocumento, setTipoDocumento] = useState<TipoDocumento>('DNI')
    const [numeroDocumento, setNumeroDocumento] = useState('')
    const [contrasena, setContrasena] = useState('')
    const [verContrasena, setVerContrasena] = useState(false)
    const [error, setError] = useState<string | null>(null)
    const [cargando, setCargando] = useState(false)
    const navigate = useNavigate()
    const documento = DOCUMENTOS.find(d => d.valor === tipoDocumento) ?? DOCUMENTOS[0]

    async function manejarEnvio(e: React.FormEvent) {
        e.preventDefault()
        setError(null)
        setCargando(true)

        try {
            const respuesta = await login({ tipoDocumento, numeroDocumento, contrasena })
            guardarSesion(respuesta)
            navigate('/inicio', { replace: true })
        } catch (err) {
            if (err instanceof ErrorApi) {
                setError(err.problema.detail) /* 401, 429, 400... el mensaje del backend  */
            } else {
                setError('No se pudo conectar con el servidor.')
            }
        } finally {
            setCargando(false)
        }
    }

    return (
        <div className="vp-login">
            <section className="vp-login-lateral">
                <p className="vp-login-bienvenida">Bienvenido a</p>
                <h1 className="vp-login-marca">VOLTIO <span>&amp;</span> PEDAL</h1>
                <p className="vp-login-lema">Sistema de control de inventario para scooters, repuestos y accesorios.</p>
                <ul className="vp-login-lista">
                    <li>Control de stock y kardex</li>
                    <li>Ventas y servicio técnico</li>
                    <li>Reportes e historial de auditoría</li>
                </ul>
            </section>

            <section className="vp-login-formulario">
                <div className="card card-body vp-login-caja p-4">
                    <h2 className="h3">Inicia sesión</h2>
                    <p className="text-muted mb-4">Ingresa con tu documento y tu contraseña.</p>

                    <form onSubmit={manejarEnvio}>
                        <div className="mb-3">
                            <label htmlFor="tipoDocumento" className="form-label">Tipo de documento</label>
                            <select id="tipoDocumento" className="form-select"
                                value={tipoDocumento}
                                onChange={e => setTipoDocumento(e.target.value as TipoDocumento)}>
                                {DOCUMENTOS.map(d => <option key={d.valor} value={d.valor}>{d.texto}</option>)}
                            </select>
                        </div>

                        <div className="mb-3">
                            <label htmlFor="documento" className="form-label">Número de documento</label>
                            <input id="documento" className="form-control" required autoFocus
                                autoComplete="username"
                                placeholder={documento.ayuda}
                                maxLength={tipoDocumento === 'DNI' ? 8 : undefined}
                                value={numeroDocumento}
                                onChange={e => setNumeroDocumento(e.target.value)} />
                        </div>

                        <div className="mb-2">
                            <label htmlFor="contrasena" className="form-label">Contraseña</label>
                            <div className="input-group">
                                <input id="contrasena" className="form-control" required
                                    type={verContrasena ? 'text' : 'password'}
                                    autoComplete="current-password"
                                    value={contrasena}
                                    onChange={e => setContrasena(e.target.value)} />
                                <button type="button" className="btn btn-outline-secondary"
                                    onClick={() => setVerContrasena(v => !v)}>
                                    {verContrasena ? 'Ocultar' : 'Mostrar'}
                                </button>
                            </div>
                        </div>

                        <div className="text-end mb-3">
                            <Link to="/recuperar-contrasena" className="small">¿Olvidaste tu contraseña?</Link>
                        </div>

                        {error && <div className="alert alert-danger">{error}</div>}

                        <button type="submit" className="btn btn-primary w-100 py-2" disabled={cargando}>
                            {cargando ? 'Ingresando...' : 'Ingresar'}
                        </button>
                    </form>

                    <p className="text-center text-muted small mt-4 mb-0">
                        ¿No tienes cuenta? Solicítala al administrador.
                    </p>
                </div>
            </section>
        </div>
    )
}

export default LoginPage