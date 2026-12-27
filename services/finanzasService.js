import pool from '../config/database.js';
import FinanzasRepository from '../repositories/finanzasRepository.js';
import ContratoRepository from '../repositories/contratoRepository.js';
import MovimientoFinanciero from '../models/movimientoFinanciero.js';

class FinanzasService {
    // El pool se puede inyectar para probar el servicio sin una base real.
    constructor(
        finanzasRepository = new FinanzasRepository(),
        contratoRepository = new ContratoRepository(),
        db = pool
    ) {
        this.finanzasRepository = finanzasRepository;
        this.contratoRepository = contratoRepository;
        this.db = db;
    }

    async registrarMovimiento(datosMovimiento) {
        // El modelo valida primero (tipo, monto, fecha, ids obligatorios), antes de abrir la conexión.
        const movimiento = new MovimientoFinanciero(datosMovimiento);

        const conn = await this.db.getConnection();
        try {
            await conn.beginTransaction();

            // El contrato debe existir y ser del mismo cliente: si no, el pago quedaría
            // a nombre de un cliente y sumaría en el contrato de otro.
            if (movimiento.idContrato) {
                const contrato = await this.contratoRepository.buscarPorId(movimiento.idContrato, conn);
                if (!contrato) {
                    throw new Error(`No existe un contrato con ID ${movimiento.idContrato}.`);
                }
                if (Number(contrato.id_cliente) !== Number(movimiento.idCliente)) {
                    throw new Error(
                        `El contrato ${movimiento.idContrato} no pertenece al cliente ${movimiento.idCliente}.`
                    );
                }
            }

            const id = await this.finanzasRepository.crear(movimiento, conn);

            await conn.commit();
            return id;
        } catch (error) {
            await conn.rollback();
            throw error;
        } finally {
            conn.release();
        }
    }

    async listar() {
        return this.finanzasRepository.listar();
    }

    async balancePorCliente(idCliente) {
        return this.finanzasRepository.balancePorCliente(idCliente);
    }

    async balancePorFecha(desde, hasta) {
        return this.finanzasRepository.balancePorFecha(desde, hasta);
    }
}

export default FinanzasService;
