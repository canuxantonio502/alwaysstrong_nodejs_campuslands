import { esEmailValido, esTelefonoValido } from '../utils/validators.js';

class Cliente{
    constructor({nombre, telefono, correo, fechaIngreso, estado}){
        this.nombre = nombre;
        this.telefono = telefono;
        this.correo = correo;
        this.fechaIngreso = fechaIngreso;
        this.estado = estado;
        this.validar();
    }

    validar(){
        if(!this.nombre || this.nombre.trim().length < 3){
            throw new Error("El nombre del cliente es obligatorio (mínimo 3 caracteres).");
        }
        if(!esEmailValido(this.correo)){
            throw new Error("Correo electrónico inválido.");
        }
        if(!esTelefonoValido(this.telefono)){
            throw new Error("Número de teléfono inválido");
        }
    }
}

export default Cliente;
