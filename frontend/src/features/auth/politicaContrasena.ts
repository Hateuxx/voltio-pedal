/* Espejo de PoliticaContrasena.java: 8 a 72 caracteres, con mayúscula, minúscula, número y carácter especial */
export const REGLAS_CONTRASENA: { texto: string; cumple: (valor: string) => boolean }[] = [
    { texto: 'Entre 8 y 72 caracteres', cumple: v => v.length >= 8 && v.length <= 72 },
    { texto: 'Al menos una letra mayúscula', cumple: v => /[A-Z]/.test(v) },
    { texto: 'Al menos una letra minúscula', cumple: v => /[a-z]/.test(v) },
    { texto: 'Al menos un número', cumple: v => /\d/.test(v) },
    { texto: 'Al menos un carácter especial (por ejemplo ! @ # $ %)', cumple: v => /[^a-zA-Z0-9]/.test(v) },
]

export const cumplePolitica = (valor: string) => REGLAS_CONTRASENA.every(r => r.cumple(valor))