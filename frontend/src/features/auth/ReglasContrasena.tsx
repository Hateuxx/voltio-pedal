import { REGLAS_CONTRASENA } from './politicaContrasena'

/* Lista que se va marcando en verde mientras la contraseña cumple cada regla */
function ReglasContrasena({ valor }: { valor: string }) {
    return (
        <ul className="list-unstyled small mb-3">
            {REGLAS_CONTRASENA.map(r => {
                const ok = r.cumple(valor)
                return <li key={r.texto} className={ok ? 'text-success' : 'text-muted'}>{ok ? '✓' : '○'} {r.texto}</li>
            })}
        </ul>
    )
}

export default ReglasContrasena