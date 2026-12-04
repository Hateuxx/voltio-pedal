import { useState } from 'react'
import { mensajeDeError } from '../api/cliente'

/* Lo que una pantalla necesita para pedir confirmación antes de una acción (sin motivo) */
export interface AccionConfirmable {
    titulo: string
    mensaje: string
    textoBoton: string
    peligro?: boolean
    ejecutar: () => Promise<void>
}

/* Modal de Bootstrap controlado por React (sin el JS de Bootstrap) */
export default function DialogoConfirmar({ accion, onCerrar }: { accion: AccionConfirmable; onCerrar: () => void }) {
    const [enviando, setEnviando] = useState(false)
    const [error, setError] = useState<string | null>(null)

    async function confirmar() {
        setError(null)
        setEnviando(true)
        try {
            await accion.ejecutar()
            onCerrar()
        } catch (err) {
            setError(mensajeDeError(err))
            setEnviando(false)
        }
    }

    return (
        <>
            <div className="modal d-block" tabIndex={-1} role="dialog" aria-modal="true">
                <div className="modal-dialog modal-dialog-centered">
                    <div className="modal-content">
                        <div className="modal-header">
                            <h5 className="modal-title">{accion.titulo}</h5>
                            <button type="button" className="btn-close" aria-label="Cerrar" onClick={onCerrar} disabled={enviando} />
                        </div>
                        <div className="modal-body">
                            <p className="mb-0">{accion.mensaje}</p>
                            {error && <div className="alert alert-danger mt-3 mb-0">{error}</div>}
                        </div>
                        <div className="modal-footer">
                            <button type="button" className="btn btn-outline-secondary" onClick={onCerrar} disabled={enviando}>Cancelar</button>
                            <button type="button" className={`btn ${accion.peligro ? 'btn-danger' : 'btn-primary'}`}
                                onClick={confirmar} disabled={enviando}>
                                {enviando ? 'Procesando...' : accion.textoBoton}
                            </button>
                        </div>
                    </div>
                </div>
            </div>
            <div className="modal-backdrop show" />
        </>
    )
}