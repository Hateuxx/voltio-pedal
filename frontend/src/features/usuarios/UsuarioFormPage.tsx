import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { ErrorApi } from '../../api/cliente'
import type { RolUsuario } from '../auth/authApi'
import { cumplePolitica } from '../auth/politicaContrasena'
import ReglasContrasena from '../auth/ReglasContrasena'
import { crearUsuario, ETIQUETA_ROL, type TipoDocumento, type UsuarioRequest } from './usuariosApi'

const DOCUMENTOS: { valor: TipoDocumento; texto: string }[] = [
    { valor: 'DNI', texto: 'DNI' },
    { valor: 'CE', texto: 'Carné de extranjería' },
    { valor: 'PASAPORTE', texto: 'Pasaporte' },
]

/* Sugerencias para la pregunta de seguridad (se puede escribir otra) */
const PREGUNTAS = [
    '¿Cuál es el nombre de tu primera mascota?',
    '¿En qué ciudad naciste?',
    '¿Cuál es el nombre de tu mejor amigo de la infancia?',
    '¿Cuál es tu comida favorita?',
]

/* En el formulario TODO es string: un <input> no acepta null */
const VACIO = {
    tipoDocumento: 'DNI',
    numeroDocumento: '',
    nombres: '',
    apellidos: '',
    rol: 'OPERADOR_TIENDA',
    contrasena: '',
    preguntaSeguridad: '',
    respuestaSeguridad: '',
}

export default function UsuarioFormPage() {
    const navigate = useNavigate()
    const [datos, setDatos] = useState(VACIO)
    const [errores, setErrores] = useState<Record<string, string>>({})
    const [errorGuardar, setErrorGuardar] = useState<string | null>(null)
    const [guardando, setGuardando] = useState(false)
    const [verContrasena, setVerContrasena] = useState(false)

    function cambiar(campo: keyof typeof VACIO, valor: string) {
        setDatos(prev => ({ ...prev, [campo]: valor }))
    }

    const clase = (campo: string) => `form-control ${errores[campo] ? 'is-invalid' : ''}`
    const mensaje = (campo: string) => errores[campo] && <div className="invalid-feedback">{errores[campo]}</div>

    async function guardar(e: FormEvent) {
        e.preventDefault()
        setErrorGuardar(null)
        setErrores({})
        setGuardando(true)

        try {
            const enviar: UsuarioRequest = {
                tipoDocumento: datos.tipoDocumento as TipoDocumento,
                numeroDocumento: datos.numeroDocumento.trim(),
                nombres: datos.nombres.trim(),
                apellidos: datos.apellidos.trim(),
                rol: datos.rol as RolUsuario,
                contrasena: datos.contrasena,
                preguntaSeguridad: datos.preguntaSeguridad.trim(),
                respuestaSeguridad: datos.respuestaSeguridad.trim(),
            }
            const creado = await crearUsuario(enviar)
            navigate('/usuarios', { state: { creado: `${creado.nombres} ${creado.apellidos}` } })
        } catch (err) {
            if (err instanceof ErrorApi) {
                setErrores(err.problema.errores ?? {})
                setErrorGuardar(err.problema.detail)
            } else {
                setErrorGuardar('No se pudo conectar con el servidor.')
            }
        } finally {
            setGuardando(false)
        }
    }

    return (
        <>
            <h1 className="h3 mb-1">Nuevo usuario</h1>
            <p className="text-muted mb-4">Crea la cuenta y entrégale al usuario su contraseña inicial y la respuesta de seguridad.</p>
            {errorGuardar && <div className="alert alert-danger">{errorGuardar}</div>}

            <form onSubmit={guardar} noValidate>
                <div className="row g-4">
                    <div className="col-lg-6">
                        <div className="card card-body h-100">
                            <h2 className="h6 mb-3">Datos personales y rol</h2>

                            <div className="row g-3">
                                <div className="col-md-5">
                                    <label htmlFor="tipoDocumento" className="form-label">Tipo de documento *</label>
                                    <select id="tipoDocumento" className="form-select" value={datos.tipoDocumento}
                                        onChange={e => cambiar('tipoDocumento', e.target.value)}>
                                        {DOCUMENTOS.map(d => <option key={d.valor} value={d.valor}>{d.texto}</option>)}
                                    </select>
                                </div>
                                <div className="col-md-7">
                                    <label htmlFor="numeroDocumento" className="form-label">Número de documento *</label>
                                    <input id="numeroDocumento" className={clase('numeroDocumento')} value={datos.numeroDocumento}
                                        maxLength={datos.tipoDocumento === 'DNI' ? 8 : 20}
                                        onChange={e => cambiar('numeroDocumento', e.target.value)} />
                                    {mensaje('numeroDocumento')}
                                </div>
                                <div className="col-md-6">
                                    <label htmlFor="nombres" className="form-label">Nombres *</label>
                                    <input id="nombres" className={clase('nombres')} value={datos.nombres} maxLength={100}
                                        onChange={e => cambiar('nombres', e.target.value)} />
                                    {mensaje('nombres')}
                                </div>
                                <div className="col-md-6">
                                    <label htmlFor="apellidos" className="form-label">Apellidos *</label>
                                    <input id="apellidos" className={clase('apellidos')} value={datos.apellidos} maxLength={100}
                                        onChange={e => cambiar('apellidos', e.target.value)} />
                                    {mensaje('apellidos')}
                                </div>
                                <div className="col-12">
                                    <label htmlFor="rol" className="form-label">Rol *</label>
                                    <select id="rol" className={`form-select ${errores.rol ? 'is-invalid' : ''}`} value={datos.rol}
                                        onChange={e => cambiar('rol', e.target.value)}>
                                        {(Object.keys(ETIQUETA_ROL) as RolUsuario[]).map(r => <option key={r} value={r}>{ETIQUETA_ROL[r]}</option>)}
                                    </select>
                                    {mensaje('rol')}
                                </div>
                            </div>
                        </div>
                    </div>

                    <div className="col-lg-6">
                        <div className="card card-body h-100">
                            <h2 className="h6 mb-3">Acceso y seguridad</h2>

                            <div className="mb-2">
                                <label htmlFor="contrasena" className="form-label">Contraseña inicial *</label>
                                <div className="input-group">
                                    <input id="contrasena" className={clase('contrasena')} autoComplete="new-password"
                                        type={verContrasena ? 'text' : 'password'} value={datos.contrasena}
                                        onChange={e => cambiar('contrasena', e.target.value)} />
                                    <button type="button" className="btn btn-outline-secondary"
                                        onClick={() => setVerContrasena(v => !v)}>
                                        {verContrasena ? 'Ocultar' : 'Mostrar'}
                                    </button>
                                    {mensaje('contrasena')}
                                </div>
                            </div>
                            <ReglasContrasena valor={datos.contrasena} />

                            <div className="mb-3">
                                <label htmlFor="preguntaSeguridad" className="form-label">Pregunta de seguridad *</label>
                                <input id="preguntaSeguridad" className={clase('preguntaSeguridad')} list="preguntas"
                                    value={datos.preguntaSeguridad} maxLength={150}
                                    onChange={e => cambiar('preguntaSeguridad', e.target.value)} />
                                <datalist id="preguntas">
                                    {PREGUNTAS.map(p => <option key={p} value={p} />)}
                                </datalist>
                                {mensaje('preguntaSeguridad')}
                            </div>

                            <div>
                                <label htmlFor="respuestaSeguridad" className="form-label">Respuesta de seguridad *</label>
                                <input id="respuestaSeguridad" className={clase('respuestaSeguridad')} autoComplete="off"
                                    value={datos.respuestaSeguridad}
                                    onChange={e => cambiar('respuestaSeguridad', e.target.value)} />
                                {mensaje('respuestaSeguridad')}
                                <div className="form-text">Se guarda cifrada. El usuario la necesitará para recuperar su contraseña.</div>
                            </div>
                        </div>
                    </div>
                </div>

                <div className="mt-4">
                    <button type="submit" className="btn btn-primary" disabled={guardando || !cumplePolitica(datos.contrasena)}>
                        {guardando ? 'Guardando...' : 'Crear usuario'}
                    </button>
                    <Link to="/usuarios" className="btn btn-outline-secondary ms-2">Cancelar</Link>
                </div>
            </form>
        </>
    )
}