import { useState } from 'react'
import { Link } from 'react-router-dom'
import { mensajeDeError } from '../../api/cliente'
import { obtenerPregunta, restablecerContrasena, type LoginRequest } from './authApi'
import { cumplePolitica } from './politicaContrasena'
import ReglasContrasena from './ReglasContrasena'

type TipoDocumento = LoginRequest['tipoDocumento']

const DOCUMENTOS: { valor: TipoDocumento; texto: string; ayuda: string }[] = [
    { valor: 'DNI', texto: 'DNI', ayuda: '8 dígitos' },
    { valor: 'CE', texto: 'Carné de extranjería', ayuda: 'Número de carné' },
    { valor: 'PASAPORTE', texto: 'Pasaporte', ayuda: 'Número de pasaporte' },
]

/* Paso 1: documento · Paso 2: pregunta de seguridad y nueva contraseña · Paso 3: listo */
type Paso = 1 | 2 | 3

function RecuperarContrasenaPage() {
    const [paso, setPaso] = useState<Paso>(1)
    const [tipoDocumento, setTipoDocumento] = useState<TipoDocumento>('DNI')
    const [numeroDocumento, setNumeroDocumento] = useState('')
    const [pregunta, setPregunta] = useState('')
    const [respuesta, setRespuesta] = useState('')
    const [nueva, setNueva] = useState('')
    const [confirmar, setConfirmar] = useState('')
    const [verContrasena, setVerContrasena] = useState(false)
    const [error, setError] = useState<string | null>(null)
    const [cargando, setCargando] = useState(false)
    const documento = DOCUMENTOS.find(d => d.valor === tipoDocumento) ?? DOCUMENTOS[0]

    const coinciden = nueva === confirmar
    const puedeRestablecer = respuesta.trim() !== '' && cumplePolitica(nueva) && coinciden && !cargando

    async function continuar(e: React.FormEvent) {
        e.preventDefault()
        setError(null)
        setCargando(true)
        try {
            const r = await obtenerPregunta({ tipoDocumento, numeroDocumento })
            setPregunta(r.pregunta)
            setPaso(2)
        } catch (err) {
            setError(mensajeDeError(err))
        } finally {
            setCargando(false)
        }
    }

    async function restablecer(e: React.FormEvent) {
        e.preventDefault()
        setError(null)
        setCargando(true)
        try {
            await restablecerContrasena({ tipoDocumento, numeroDocumento, respuestaSeguridad: respuesta, nuevaContrasena: nueva })
            setPaso(3)
        } catch (err) {
            setError(mensajeDeError(err))
        } finally {
            setCargando(false)
        }
    }

    return (
        <div className="vp-login">
            <section className="vp-login-lateral">
                <p className="vp-login-bienvenida">Recupera el acceso a</p>
                <h1 className="vp-login-marca">VOLTIO <span>&amp;</span> PEDAL</h1>
                <p className="vp-login-lema">Responde tu pregunta de seguridad y crea una contraseña nueva.</p>
                <ul className="vp-login-lista">
                    <li>1. Indica tu documento</li>
                    <li>2. Responde tu pregunta de seguridad</li>
                    <li>3. Crea tu nueva contraseña</li>
                </ul>
            </section>

            <section className="vp-login-formulario">
                <div className="card card-body vp-login-caja p-4">
                    {paso === 1 && (
                        <>
                            <h2 className="h3">¿Olvidaste tu contraseña?</h2>
                            <p className="text-muted mb-4">Ingresa tu documento para continuar.</p>

                            <form onSubmit={continuar}>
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
                                        placeholder={documento.ayuda}
                                        maxLength={tipoDocumento === 'DNI' ? 8 : undefined}
                                        value={numeroDocumento}
                                        onChange={e => setNumeroDocumento(e.target.value)} />
                                </div>

                                {error && <div className="alert alert-danger">{error}</div>}

                                <button type="submit" className="btn btn-primary w-100 py-2" disabled={cargando}>
                                    {cargando ? 'Buscando...' : 'Continuar'}
                                </button>
                            </form>
                        </>
                    )}

                    {paso === 2 && (
                        <>
                            <h2 className="h3">Nueva contraseña</h2>
                            <p className="text-muted mb-3">Responde tu pregunta de seguridad y elige una contraseña nueva.</p>

                            <div className="alert alert-secondary py-2">
                                <div className="small text-muted">Pregunta de seguridad</div>
                                <strong>{pregunta}</strong>
                            </div>

                            <form onSubmit={restablecer}>
                                <div className="mb-3">
                                    <label htmlFor="respuesta" className="form-label">Tu respuesta</label>
                                    <input id="respuesta" className="form-control" required autoFocus autoComplete="off"
                                        value={respuesta}
                                        onChange={e => setRespuesta(e.target.value)} />
                                </div>

                                <div className="mb-2">
                                    <label htmlFor="nueva" className="form-label">Nueva contraseña</label>
                                    <div className="input-group">
                                        <input id="nueva" className="form-control" required autoComplete="new-password"
                                            type={verContrasena ? 'text' : 'password'}
                                            value={nueva}
                                            onChange={e => setNueva(e.target.value)} />
                                        <button type="button" className="btn btn-outline-secondary"
                                            onClick={() => setVerContrasena(v => !v)}>
                                            {verContrasena ? 'Ocultar' : 'Mostrar'}
                                        </button>
                                    </div>
                                </div>

                                <ReglasContrasena valor={nueva} />

                                <div className="mb-3">
                                    <label htmlFor="confirmar" className="form-label">Confirma la contraseña</label>
                                    <input id="confirmar" className="form-control" required autoComplete="new-password"
                                        type={verContrasena ? 'text' : 'password'}
                                        value={confirmar}
                                        onChange={e => setConfirmar(e.target.value)} />
                                    {confirmar !== '' && !coinciden && <div className="form-text text-danger">Las contraseñas no coinciden.</div>}
                                </div>

                                {error && <div className="alert alert-danger">{error}</div>}

                                <button type="submit" className="btn btn-primary w-100 py-2" disabled={!puedeRestablecer}>
                                    {cargando ? 'Guardando...' : 'Restablecer contraseña'}
                                </button>
                                <button type="button" className="btn btn-link w-100 mt-2"
                                    onClick={() => { setPaso(1); setError(null); setRespuesta(''); setNueva(''); setConfirmar('') }}>
                                    Cambiar documento
                                </button>
                            </form>
                        </>
                    )}

                    {paso === 3 && (
                        <>
                            <h2 className="h3">¡Listo!</h2>
                            <div className="alert alert-success">Tu contraseña se restableció correctamente. Ya puedes iniciar sesión con la nueva.</div>
                            <Link to="/login" className="btn btn-primary w-100 py-2">Ir a iniciar sesión</Link>
                        </>
                    )}

                    {paso !== 3 && (
                        <p className="text-center small mt-4 mb-0">
                            <Link to="/login">Volver a iniciar sesión</Link>
                        </p>
                    )}
                </div>
            </section>
        </div>
    )
}

export default RecuperarContrasenaPage