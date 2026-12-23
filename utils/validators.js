export const esEmailValido = (correo) => /^[\w.+-]+@([\w-]+\.)+[a-zA-Z]{2,}$/.test(correo ?? '');
export const esTelefonoValido = (telefono) => /^[0-9+\- ]{8,15}$/.test(telefono ?? '');
