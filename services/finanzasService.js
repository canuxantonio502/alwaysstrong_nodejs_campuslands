import pool from '../config/database.js';
import FinanzasRepository from '../repositories/finanzasRepository.js';
import MovimientoFinanciero from '../models/movimientoFinanciero.js';

class FinanzasService{
    // El pool se puede inyectar para probar el servicio sin una base real.
    constructor(finanzasRepository = new FinanzasRepository(), db = pool){
        this.finanzasRepository = finanzasRepository;
        this.db = db;
    }

    async registrarMovimiento(datosMovimiento){
        // El modelo valida primero (tipo, monto, fecha, ids obligatorios), antes de abrir la conexión.
        const movimiento = new MovimientoFinanciero(datosMovimiento);

        const conn = await this.db.getConnection();
        try{
            await conn.beginTransaction();

            // El contrato debe existir y ser del mismo cliente: si no, el pago quedaría
            // a nombre de un cliente y sumaría en el contrato de otro.
            if(movimiento.idContrato){
                const [contratos] = await conn.query(
                    "SELECT id_contrato, id_cliente FROM contratos WHERE id_contrato = ?",
                    [movimiento.idContrato]
                );
                if(!contratos.length){
                    throw new Error(`No existe un contrato con ID ${movimiento.idContrato}.`);
                }
                if(Number(contratos[0].id_cliente) !== Number(movimiento.idCliente)){
                    throw new Error(`El contrato ${movimiento.idContrato} no pertenece al cliente ${movimiento.idCliente}.`);
                }
            }

            const id = await this.finanzasRepository.crear(movimiento, conn);

            await conn.commit();
            return id;
        }catch(error){
            await conn.rollback();
            throw error;
        }finally{
            conn.release();
        }
    }
}


export default FinanzasService;
