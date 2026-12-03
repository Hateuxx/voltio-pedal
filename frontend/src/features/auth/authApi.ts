import { api } from '../../api/cliente'

export type RolUsuario = 'ADMINISTRADOR' | 'OPERADOR_TIENDA' | 'TECNICO'

/* Espejo de LoginRequest.java */
export interface LoginRequest {
    tipoDocumento: 'DNI' | 'CE' | 'PASAPORTE'
    numeroDocumento: string
    contrasena: string
}

/* Espejo de LoginResponse.java */
export interface LoginResponse {
    token: string
    tipoToken: string
    fechaExpiracion: string
    nombres: string
    apellidos: string
    rol: RolUsuario
}

export function login(datos: LoginRequest) {
    return api<LoginResponse>('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify(datos)
    })
}

/* Espejo de PreguntaResponse.java */
export interface PreguntaResponse {
    pregunta: string
}

/* Paso 1 de recuperar contraseña: devuelve la pregunta de seguridad (público) */
export function obtenerPregunta(datos: Pick<LoginRequest, 'tipoDocumento' | 'numeroDocumento'>) {
    return api<PreguntaResponse>('/api/auth/recuperar/pregunta', {
        method: 'POST',
        body: JSON.stringify(datos)
    })
}

/* Espejo de RestablecerRequest.java */
export interface RestablecerRequest {
    tipoDocumento: LoginRequest['tipoDocumento']
    numeroDocumento: string
    respuestaSeguridad: string
    nuevaContrasena: string
}

/* Paso 2: restablece la contraseña (el backend responde 204, sin cuerpo) */
export function restablecerContrasena(datos: RestablecerRequest) {
    return api<void>('/api/auth/recuperar/restablecer', {
        method: 'POST',
        body: JSON.stringify(datos)
    })
}