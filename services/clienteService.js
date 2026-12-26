import ClienteRepository from '../repositories/clienteRepository.js';
import Cliente from '../models/cliente.js';

class ClienteService {
    constructor(clienteRepository = new ClienteRepository()) {
        this.clienteRepository = clienteRepository;
    }

    async crear(datos) {
        return this.clienteRepository.crear(new Cliente(datos));
    }

    async listar() {
        return this.clienteRepository.listar();
    }

    async buscarPorId(id) {
        const cliente = await this.clienteRepository.buscarPorId(id);
        if (!cliente) throw new Error(`No existe un cliente con ID ${id}.`);
        return cliente;
    }

    async actualizar(id, datos) {
        await this.buscarPorId(id);
        await this.clienteRepository.actualizar(id, new Cliente(datos));
        return this.buscarPorId(id);
    }

    async eliminar(id) {
        await this.buscarPorId(id);
        try {
            return await this.clienteRepository.eliminar(id);
        } catch (error) {
            if (error.code === 'ER_ROW_IS_REFERENCED_2') {
                throw new Error(
                    `No se puede eliminar el cliente ${id} porque tiene contratos o movimientos registrados.`
                );
            }
            throw error;
        }
    }
}

export default ClienteService;
