import { aFechaLocal } from '../utils/formatters.js';

class PlanNutricional{
    constructor({idContrato, fechaInicio, fechaFin}){
        this.idContrato = idContrato;
        this.fechaInicio = fechaInicio ? aFechaLocal(fechaInicio) : null;
        this.fechaFin = fechaFin ? aFechaLocal(fechaFin) : null;
        this.validar();
    }

    validar(){
        if(!this.idContrato){
            throw new Error("El id del contrato es obligatorio.");
        }
        if(this.fechaInicio && this.fechaFin && this.fechaInicio > this.fechaFin){
            throw new Error("La fecha de inicio no puede ser posterior a la fecha de finalización.");
        }
    }
}

export default PlanNutricional;
