import SeguimientoRepository from '../repositories/seguimientoRepository.js';
import ContratoRepository from '../repositories/contratoRepository.js';
import Seguimiento from '../models/seguimiento.js';

class SeguimientoService {
    constructor(seguimientoRepository = new SeguimientoRepository(), contratoRepository = new ContratoRepository()) {
        this.seguimientoRepository = seguimientoRepository;
        this.contratoRepository = contratoRepository;
    }

    // El menú también la usa antes de pedir los datos, para no hacer llenar
    // un formulario que de todos modos se va a rechazar.
    async verificarContratoActivo(idContrato) {
        const contrato = await this.contratoRepository.buscarPorId(idContrato);
        if (!contrato) throw new Error(`No existe un contrato con ID ${idContrato}.`);
        if (contrato.estado !== 'activo') {
            throw new Error(`El contrato ${idContrato} no está activo (estado: ${contrato.estado}).`);
        }
    }

    async registrar(datos) {
        await this.verificarContratoActivo(datos.idContrato);
        return this.seguimientoRepository.crear(new Seguimiento(datos));
    }

    // Del más antiguo al más reciente.
    async listarPorContrato(idContrato) {
        return this.seguimientoRepository.listarPorContrato(idContrato);
    }

    async eliminar(id) {
        const eliminado = await this.seguimientoRepository.eliminar(id);
        if (!eliminado) throw new Error(`No existe un registro con ID ${id}.`);
        return true;
    }
}

export default SeguimientoService;
