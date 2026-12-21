import ContratoFactory from '../factory/contratoFactory.js';
import ContratoRepository from '../repositories/contratoRepository.js';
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

    // Cancelar solo cambia el estado: los seguimientos son el historial físico del cliente
    // y se conservan, igual que los pagos y los planes nutricionales del contrato.
    async cancelar(idContrato){
        const conn = await this.db.getConnection();
        try{
            await conn.beginTransaction();

            // FOR UPDATE bloquea el contrato hasta el commit, para que dos cancelaciones
            // al mismo tiempo no pasen ambas la revisión del estado.
            const [contratos] = await conn.query(
                "SELECT id_contrato, estado FROM contratos WHERE id_contrato = ? FOR UPDATE",
                [idContrato]
            );
            if(!contratos.length){
                throw new Error(`No existe un contrato con ID ${idContrato}.`);
            }
            if(contratos[0].estado === 'cancelado'){
                throw new Error('Este contrato ya se encuentra cancelado.');
            }

            const [resultado] = await conn.query(
                "UPDATE contratos SET estado = 'cancelado' WHERE id_contrato = ?",
                [idContrato]
            );

            await conn.commit();
            return resultado.affectedRows > 0;
        }catch(error){
            await conn.rollback();
            throw error;
        }finally{
            conn.release();
        }
    }
}

export default ContratoService;
