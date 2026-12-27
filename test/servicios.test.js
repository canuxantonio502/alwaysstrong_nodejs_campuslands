process.env.TZ = 'America/Guatemala';

import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import ClienteService from '../services/clienteService.js';
import PlanEntrenamientoService from '../services/planService.js';
import ContratoService from '../services/contratoService.js';
import SeguimientoService from '../services/seguimientoService.js';
import NutricionService from '../services/nutricionService.js';

// Repositorio en memoria con las operaciones que usan los servicios.
const crearRepo = (filas = {}, { errorAlEliminar } = {}) => {
    const llamadas = [];
    return {
        llamadas,
        crear: async (datos) => {
            llamadas.push(['crear', datos]);
            return 10;
        },
        buscarPorId: async (id) => filas[id] ?? null,
        actualizar: async (id, datos) => {
            llamadas.push(['actualizar', id, datos]);
            return true;
        },
        eliminar: async (id) => {
            llamadas.push(['eliminar', id]);
            if (errorAlEliminar)
                throw Object.assign(new Error('Cannot delete or update a parent row'), { code: errorAlEliminar });
            return Boolean(filas[id]);
        }
    };
};

const cliente = {
    nombre: 'Ana Lucía',
    telefono: '55123456',
    correo: 'ana@example.com',
    fechaIngreso: '2026-10-05',
    estado: 'activo'
};
const plan = { nombre: 'Espartano', duracionSemanas: 16, nivel: 'avanzado', precioBase: 750 };

for (const [nombre, Servicio, datos, enUso] of [
    ['cliente', ClienteService, cliente, /tiene contratos o movimientos/],
    ['plan', PlanEntrenamientoService, plan, /tiene contratos registrados/]
]) {
    test(`${nombre}: crear valida con el modelo antes de guardar`, async () => {
        const repo = crearRepo();
        assert.equal(await new Servicio(repo).crear(datos), 10);
        await assert.rejects(new Servicio(repo).crear({ ...datos, nombre: 'x' }), /nombre/);
        assert.equal(repo.llamadas.length, 1);
    });

    test(`${nombre}: buscar, actualizar y eliminar avisan si el ID no existe`, async () => {
        const repo = crearRepo();
        const servicio = new Servicio(repo);
        const noExiste = new RegExp(`No existe un ${nombre} con ID 99`);
        await assert.rejects(servicio.buscarPorId(99), noExiste);
        await assert.rejects(servicio.actualizar(99, datos), noExiste);
        await assert.rejects(servicio.eliminar(99), noExiste);
        assert.equal(repo.llamadas.length, 0);
    });

    test(`${nombre}: eliminar explica que está en uso y no esconde otros errores`, async () => {
        await assert.rejects(
            new Servicio(crearRepo({ 1: {} }, { errorAlEliminar: 'ER_ROW_IS_REFERENCED_2' })).eliminar(1),
            enUso
        );
        await assert.rejects(
            new Servicio(crearRepo({ 1: {} }, { errorAlEliminar: 'ECONNREFUSED' })).eliminar(1),
            /parent row/
        );
        assert.equal(await new Servicio(crearRepo({ 1: {} })).eliminar(1), true);
    });
}

const contrato = {
    id_contrato: 1,
    id_cliente: 1,
    id_plan: 2,
    precio: '500.00',
    fecha_inicio: new Date(2026, 10, 2),
    fecha_fin: new Date(2027, 0, 25),
    estado: 'activo'
};

test('contrato: un campo vacío conserva su valor al actualizar', async () => {
    const repo = crearRepo({ 1: contrato });
    const servicio = new ContratoService(repo, {});

    await servicio.actualizar(1, { fechaFin: '', estado: 'finalizado' });
    assert.deepEqual(repo.llamadas[0], ['actualizar', 1, { fechaFin: contrato.fecha_fin, estado: 'finalizado' }]);

    await servicio.actualizar(1, { fechaFin: '2027-02-01', estado: '' });
    assert.deepEqual(repo.llamadas[1], ['actualizar', 1, { fechaFin: '2027-02-01', estado: 'activo' }]);
});

test('contrato: actualizar rechaza un estado inválido o un ID inexistente', async () => {
    const repo = crearRepo({ 1: contrato });
    const servicio = new ContratoService(repo, {});
    await assert.rejects(servicio.actualizar(1, { fechaFin: '', estado: 'pausado' }), /Estado inválido/);
    await assert.rejects(servicio.actualizar(99, { fechaFin: '', estado: '' }), /No existe un contrato con ID 99/);
    assert.equal(repo.llamadas.length, 0);
});

test('seguimiento: solo se registra en un contrato activo', async () => {
    const repo = crearRepo();
    const servicio = new SeguimientoService(repo, crearRepo({ 1: contrato, 7: { ...contrato, estado: 'cancelado' } }));
    const datos = { fecha: '2026-12-14', peso: 66.5 };

    assert.equal(await servicio.registrar({ ...datos, idContrato: 1 }), 10);
    await assert.rejects(servicio.registrar({ ...datos, idContrato: 7 }), /no está activo \(estado: cancelado\)/);
    await assert.rejects(servicio.registrar({ ...datos, idContrato: 99 }), /No existe un contrato/);
    await assert.rejects(servicio.eliminar(99), /No existe un registro con ID 99/);
    assert.equal(repo.llamadas.filter((l) => l[0] === 'crear').length, 1);
});

test('capas: los menús no importan repositorios ni modelos, y los servicios no tienen SQL', () => {
    const leer = (carpeta) =>
        fs
            .readdirSync(new URL(`../${carpeta}/`, import.meta.url))
            .filter((f) => f.endsWith('.js'))
            .map((f) => [`${carpeta}/${f}`, fs.readFileSync(new URL(`../${carpeta}/${f}`, import.meta.url), 'utf8')]);

    assert.deepEqual(
        leer('commands')
            .filter(([, t]) => /from '\.\.\/(repositories|models)\//.test(t))
            .map(([f]) => f),
        []
    );
    assert.deepEqual(
        leer('services')
            .filter(([, t]) => /\.query\(/.test(t))
            .map(([f]) => f),
        []
    );
});

test('nutrición: crearPlan valida las fechas antes de guardar', async () => {
    const planes = [];
    const servicio = new NutricionService({
        crearPlan: async (p) => {
            planes.push(p);
            return 4;
        }
    });
    assert.equal(await servicio.crearPlan({ idContrato: 1, fechaInicio: '2026-12-07', fechaFin: '' }), 4);
    await assert.rejects(
        servicio.crearPlan({ idContrato: 1, fechaInicio: '2026-12-07', fechaFin: '2026-12-01' }),
        /fecha de inicio/
    );
    assert.equal(planes.length, 1);
});

test('menús: los campos con decimales los aceptan (inquirer solo admite enteros por defecto)', () => {
    const carpeta = new URL('../commands/', import.meta.url);
    const campos = fs
        .readdirSync(carpeta)
        .flatMap((f) =>
            [
                ...fs
                    .readFileSync(new URL(f, carpeta), 'utf8')
                    .matchAll(/\{[^{}]*name: '(peso|grasaCorporal|calorias|monto|precioBase)'[^{}]*\}/g)
            ].map(([bloque, nombre]) => ({ nombre, decimal: /step: 'any'/.test(bloque) }))
        );
    assert.equal(campos.length, 7);
    assert.deepEqual(
        campos.filter((c) => !c.decimal),
        []
    );
});
