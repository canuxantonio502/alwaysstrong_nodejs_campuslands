import { esEmailValido, esTelefonoValido } from '../utils/validators.js';
import { aFechaLocal } from '../utils/formatters.js';

class Cliente {
    constructor({ nombre, telefono, correo, fechaIngreso, estado }) {
        this.nombre = nombre;
        this.telefono = telefono;
        this.correo = correo;
        this.fechaIngreso = fechaIngreso;
        this.estado = estado;
        this.validar();
    }

    validar() {
        if (!this.nombre || this.nombre.trim().length < 3 || this.nombre.length > 100) {
            throw new Error('El nombre del cliente es obligatorio (entre 3 y 100 caracteres).');
        }
        if (!esEmailValido(this.correo) || this.correo.length > 100) {
            throw new Error('Correo electrónico inválido.');
        }
        if (!esTelefonoValido(this.telefono)) {
            throw new Error('Número de teléfono inválido');
        }
        if (isNaN(aFechaLocal(this.fechaIngreso).getTime())) {
            throw new Error('La fecha de ingreso es obligatoria y debe tener el formato AAAA-MM-DD.');
        }
        // Al crear no se indica estado: el repositorio guarda 'activo'.
        const estadosPermitidos = ['activo', 'inactivo'];
        if (this.estado !== undefined && !estadosPermitidos.includes(this.estado)) {
            throw new Error(`Estado inválido. Opciones: ${estadosPermitidos.join(', ')}.`);
        }
    }
}

export default Cliente;
