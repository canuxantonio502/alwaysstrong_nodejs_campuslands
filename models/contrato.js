import { aFechaOpcional } from '../utils/formatters.js';

class Contrato {
    constructor({ idCliente, idPlan, condiciones, precio, fechaInicio, fechaFin, estado }) {
        this.idCliente = idCliente;
        this.idPlan = idPlan;
        this.condiciones = condiciones;
        this.precio = precio;
        this.fechaInicio = aFechaOpcional(fechaInicio);
        this.fechaFin = aFechaOpcional(fechaFin);
        this.estado = estado;
        this.validar();
    }

    validar() {
        if (!this.idCliente || !this.idPlan) {
            throw new Error('Los identificadores de cliente y plan son obligatorios.');
        }
        if (!Number.isFinite(this.precio) || this.precio < 0) {
            throw new Error('El precio es obligatorio y no puede ser menor a 0.');
        }
        if (this.fechaInicio && this.fechaFin && this.fechaInicio > this.fechaFin) {
            throw new Error('La fecha de inicio no puede ser posterior a la fecha de finalización.');
        }
        const estadosPermitidos = ['activo', 'renovado', 'cancelado', 'finalizado'];
        if (this.estado && !estadosPermitidos.includes(this.estado)) {
            throw new Error(`Estado inválido. Opciones: ${estadosPermitidos.join(', ')}.`);
        }
    }
}

export default Contrato;
