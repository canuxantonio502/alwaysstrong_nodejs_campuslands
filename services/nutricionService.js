import NutricionRepository from '../repositories/nutricionRepository.js';
import PlanNutricional from '../models/planNutricional.js';
import AlimentoDia from '../models/alimentoDia.js';
import { aFechaLocal, formatoFechaVisible } from '../utils/formatters.js';

class NutricionService {
    constructor(nutricionRepository = new NutricionRepository()) {
        this.nutricionRepository = nutricionRepository;
    }

    async crearPlan(datos) {
        return this.nutricionRepository.crearPlan(new PlanNutricional(datos));
    }

    async reporteSemanal(idPlanNutricional, desde, hasta) {
        return this.nutricionRepository.reporteSemanal(idPlanNutricional, desde, hasta);
    }

    async registrarAlimento(datos) {
        const plan = await this.nutricionRepository.buscarPlanPorId(datos.idPlanNutricional);
        if (!plan) throw new Error(`No existe un plan nutricional con ID ${datos.idPlanNutricional}.`);

        // La vigencia del plan puede no tener inicio o fin: solo se compara contra el límite que exista.
        // Comparar contra null da resultados falsos (fecha > null siempre es true).
        const fecha = aFechaLocal(datos.fecha);
        const antesDelInicio = plan.fecha_inicio && fecha < plan.fecha_inicio;
        const despuesDelFin = plan.fecha_fin && fecha > plan.fecha_fin;
        if (antesDelInicio || despuesDelFin) {
            throw new Error(
                `La fecha debe estar entre ${formatoFechaVisible(plan.fecha_inicio)} y ${formatoFechaVisible(plan.fecha_fin)} (vigencia del plan).`
            );
        }

        const alimento = new AlimentoDia(datos); // valida tipo/rango de calorías
        return this.nutricionRepository.crearAlimento(alimento);
    }
}

export default NutricionService;
