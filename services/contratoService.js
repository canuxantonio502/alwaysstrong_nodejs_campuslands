import ContratoFactory from '../factory/contratoFactory.js';
import ContratoRepository from '../repositories/contratoRepository.js';
import Contrato from '../models/contrato.js';
import pool from '../config/database.js';

class ContratoService {
    // El pool se puede inyectar para probar el servicio sin una base real.
    constructor(contratoRepository = new ContratoRepository(), db = pool) {
        this.contratoRepository = contratoRepository;
        this.db = db;
    }

    async asociarClientePlan(cliente, plan) {
        const contrato = ContratoFactory.crearDesdeAsociacion(cliente, plan);
        return this.contratoRepository.crear(contrato);
    }

    async listar() {
        return this.contratoRepository.listar();
    }

    async buscarPorId(id) {
        const contrato = await this.contratoRepository.buscarPorId(id);
        if (!contrato) throw new Error(`No existe un contrato con ID ${id}.`);
        return contrato;
    }

    // Un campo vacío conserva el valor actual: antes, dejar la fecha en blanco la borraba.
    async actualizar(id, { fechaFin, estado }) {
        const actual = await this.buscarPorId(id);
        const cambios = {
            fechaFin: fechaFin || actual.fecha_fin,
            estado: estado || actual.estado
        };

        // El modelo valida el resultado completo antes de guardar.
        new Contrato({
            idCliente: actual.id_cliente,
            idPlan: actual.id_plan,
            condiciones: actual.condiciones,
            precio: Number(actual.precio),
            fechaInicio: actual.fecha_inicio,
            ...cambios
        });

        await this.contratoRepository.actualizar(id, cambios);
        return this.buscarPorId(id);
    }

    // Cancelar solo cambia el estado: los seguimientos son el historial físico del cliente
    // y se conservan, igual que los pagos y los planes nutricionales del contrato.
    async cancelar(idContrato) {
        const conn = await this.db.getConnection();
        try {
            await conn.beginTransaction();

            // El contrato queda bloqueado hasta el commit, para que dos cancelaciones
            // al mismo tiempo no pasen ambas la revisión del estado.
            const contrato = await this.contratoRepository.buscarPorIdYBloquear(idContrato, conn);
            if (!contrato) {
                throw new Error(`No existe un contrato con ID ${idContrato}.`);
            }
            if (contrato.estado === 'cancelado') {
                throw new Error('Este contrato ya se encuentra cancelado.');
            }

            const cancelado = await this.contratoRepository.cancelar(idContrato, conn);

            await conn.commit();
            return cancelado;
        } catch (error) {
            await conn.rollback();
            throw error;
        } finally {
            conn.release();
        }
    }
}

export default ContratoService;
