import PlanEntrenamientoRepository from '../repositories/planRepository.js';
import PlanEntrenamiento from '../models/planEntrenamiento.js';

class PlanEntrenamientoService {
    constructor(planRepository = new PlanEntrenamientoRepository()) {
        this.planRepository = planRepository;
    }

    async crear(datos) {
        return this.planRepository.crear(new PlanEntrenamiento(datos));
    }

    async listar() {
        return this.planRepository.listar();
    }

    async buscarPorId(id) {
        const plan = await this.planRepository.buscarPorId(id);
        if (!plan) throw new Error(`No existe un plan con ID ${id}.`);
        return plan;
    }

    async actualizar(id, datos) {
        await this.buscarPorId(id);
        await this.planRepository.actualizar(id, new PlanEntrenamiento(datos));
        return this.buscarPorId(id);
    }

    async eliminar(id) {
        await this.buscarPorId(id);
        try {
            return await this.planRepository.eliminar(id);
        } catch (error) {
            if (error.code === 'ER_ROW_IS_REFERENCED_2') {
                throw new Error(`No se puede eliminar el plan ${id} porque tiene contratos registrados.`);
            }
            throw error;
        }
    }
}

export default PlanEntrenamientoService;
