import { api } from '../../api/cliente'
import type { LoginRequest, RolUsuario } from '../auth/authApi'

export type TipoDocumento = LoginRequest['tipoDocumento']

export const ETIQUETA_ROL: Record<RolUsuario, string> = {
    ADMINISTRADOR: 'Administrador',
    OPERADOR_TIENDA: 'Operador de tienda',
    TECNICO: 'Técnico',
}

/* Espejo de UsuarioResponse.java */
export interface Usuario {
    idUsuario: number
    tipoDocumento: TipoDocumento
    numeroDocumento: string
    nombres: string
    apellidos: string
    rol: RolUsuario
    activo: boolean
}

/* Lo que el frontend ENVÍA (espejo de UsuarioRequest.java) */
export interface UsuarioRequest {
    tipoDocumento: TipoDocumento
    numeroDocumento: string
    nombres: string
    apellidos: string
    rol: RolUsuario
    contrasena: string
    preguntaSeguridad: string
    respuestaSeguridad: string
}

export function listarUsuarios() {
    return api<Usuario[]>('/api/usuarios')
}

export function crearUsuario(datos: UsuarioRequest) {
    return api<Usuario>('/api/usuarios', {
        method: 'POST',
        body: JSON.stringify(datos),
    })
}

export function desactivarUsuario(id: number) {
    return api<void>(`/api/usuarios/${id}/desactivar`, { method: 'PATCH' })
}

export function reactivarUsuario(id: number) {
    return api<void>(`/api/usuarios/${id}/reactivar`, { method: 'PATCH' })
}