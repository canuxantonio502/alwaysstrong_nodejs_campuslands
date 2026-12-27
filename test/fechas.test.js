// Las pruebas corren con la zona horaria de Guatemala (UTC-6), donde aparecía el error:
// new Date('2026-09-25') se leía como UTC y la fecha se guardaba un día antes.
process.env.TZ = 'America/Guatemala';

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { aFechaLocal, formatoFechaMySQL, formatoFechaVisible } from '../utils/formatters.js';
import Seguimiento from '../models/seguimiento.js';
import MovimientoFinanciero from '../models/movimientoFinanciero.js';
import AlimentoDia from '../models/alimentoDia.js';
import Contrato from '../models/contrato.js';
import PlanNutricional from '../models/planNutricional.js';
import NutricionService from '../services/nutricionService.js';

test('formatoFechaMySQL conserva el día que escribió el usuario', () => {
    assert.equal(formatoFechaMySQL('2026-09-25'), '2026-09-25');
    assert.equal(formatoFechaMySQL(' 2026-01-01 '), '2026-01-01');
});

test('formatoFechaMySQL acepta fechas que vienen de MySQL (medianoche local)', () => {
    assert.equal(formatoFechaMySQL(new Date(2026, 8, 25)), '2026-09-25');
});

test('formatoFechaMySQL devuelve null si no hay fecha', () => {
    assert.equal(formatoFechaMySQL(''), null);
    assert.equal(formatoFechaMySQL(null), null);
    assert.equal(formatoFechaMySQL(undefined), null);
});

test('formatoFechaMySQL rechaza fechas inválidas en vez de mandar NaN-NaN-NaN', () => {
    assert.throws(() => formatoFechaMySQL('abc'), /Fecha inválida/);
    assert.throws(() => formatoFechaMySQL('2026-13-45'), /Fecha inválida/);
    assert.throws(() => formatoFechaMySQL('25/09/2026'), /Fecha inválida/);
});

test('aFechaLocal da medianoche local y una fecha inválida si falta el valor', () => {
    assert.deepEqual(aFechaLocal('2026-09-25'), new Date(2026, 8, 25));
    assert.ok(isNaN(aFechaLocal(undefined).getTime()));
    assert.ok(isNaN(aFechaLocal('').getTime()));
});

test('formatoFechaVisible muestra el mismo día que guarda MySQL', () => {
    assert.equal(formatoFechaVisible(new Date(2026, 8, 25)), '2026-09-25');
    assert.equal(formatoFechaVisible(null), '-');
});

test('los modelos guardan el día escrito, no el anterior', () => {
    const seguimiento = new Seguimiento({ idContrato: 1, fecha: '2026-09-25', peso: 80 });
    assert.equal(formatoFechaMySQL(seguimiento.fecha), '2026-09-25');

    const movimiento = new MovimientoFinanciero({ tipo: 'egreso', categoria: 'luz', monto: 100, fecha: '2026-09-25' });
    assert.equal(formatoFechaMySQL(movimiento.fecha), '2026-09-25');

    const alimento = new AlimentoDia({
        idPlanNutricional: 1,
        fecha: '2026-09-25',
        nombreAlimento: 'Plátano',
        calorias: 89
    });
    assert.equal(formatoFechaMySQL(alimento.fecha), '2026-09-25');

    const contrato = new Contrato({
        idCliente: 1,
        idPlan: 1,
        precio: 250,
        fechaInicio: '2026-09-25',
        fechaFin: '2026-12-18'
    });
    assert.equal(formatoFechaMySQL(contrato.fechaInicio), '2026-09-25');
    assert.equal(formatoFechaMySQL(contrato.fechaFin), '2026-12-18');

    const plan = new PlanNutricional({ idContrato: 1, fechaInicio: '2026-09-25', fechaFin: '2026-10-25' });
    assert.equal(formatoFechaMySQL(plan.fechaInicio), '2026-09-25');
});

test('los modelos siguen rechazando una fecha vacía o inválida', () => {
    assert.throws(() => new Seguimiento({ idContrato: 1, fecha: '' }), /fecha/i);
    assert.throws(
        () => new AlimentoDia({ idPlanNutricional: 1, fecha: 'abc', nombreAlimento: 'Arroz', calorias: 100 }),
        /fecha/i
    );
});

// Servicio con un repositorio falso: el plan viene como lo entrega mysql2 (medianoche local).
const crearServicio = (plan) => {
    const servicio = new NutricionService();
    const guardados = [];
    servicio.nutricionRepository = {
        buscarPlanPorId: async () => plan,
        crearAlimento: async (alimento) => {
            guardados.push(alimento);
            return guardados.length;
        }
    };
    return { servicio, guardados };
};

const alimento = (fecha) => ({ idPlanNutricional: 1, fecha, nombreAlimento: 'Arroz', calorias: 200 });

test('registrarAlimento acepta el primer y el último día del plan', async () => {
    const { servicio, guardados } = crearServicio({
        id_plan_nutricional: 1,
        fecha_inicio: new Date(2026, 8, 25),
        fecha_fin: new Date(2026, 9, 25)
    });
    await servicio.registrarAlimento(alimento('2026-09-25'));
    await servicio.registrarAlimento(alimento('2026-10-25'));
    assert.equal(guardados.length, 2);
});

test('registrarAlimento rechaza fechas fuera de la vigencia del plan', async () => {
    const { servicio } = crearServicio({
        id_plan_nutricional: 1,
        fecha_inicio: new Date(2026, 8, 25),
        fecha_fin: new Date(2026, 9, 25)
    });
    await assert.rejects(servicio.registrarAlimento(alimento('2026-09-24')), /entre 2026-09-25 y 2026-10-25/);
    await assert.rejects(servicio.registrarAlimento(alimento('2026-10-26')), /vigencia del plan/);
});

test('registrarAlimento funciona con planes sin fecha de fin', async () => {
    const { servicio, guardados } = crearServicio({
        id_plan_nutricional: 1,
        fecha_inicio: new Date(2026, 8, 25),
        fecha_fin: null
    });
    await servicio.registrarAlimento(alimento('2027-01-15'));
    assert.equal(guardados.length, 1);
});
