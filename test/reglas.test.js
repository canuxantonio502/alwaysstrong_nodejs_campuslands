import { test } from 'node:test';
import assert from 'node:assert/strict';
import ContratoService from '../services/contratoService.js';
import FinanzasService from '../services/finanzasService.js';
import ContratoRepository from '../repositories/contratoRepository.js';

// Pool falso: responde los SELECT con las filas que se le den y anota cada consulta.
const crearDb = (filasSelect = []) => {
    const consultas = [];
    const estado = { commit: false, rollback: false, liberada: false, conexiones: 0 };
    const conn = {
        beginTransaction: async () => {},
        commit: async () => {
            estado.commit = true;
        },
        rollback: async () => {
            estado.rollback = true;
        },
        release: () => {
            estado.liberada = true;
        },
        query: async (sql, valores) => {
            consultas.push({ sql, valores });
            if (sql.startsWith('SELECT')) return [filasSelect];
            return [{ affectedRows: 1, insertId: 42 }];
        }
    };
    return {
        db: {
            getConnection: async () => {
                estado.conexiones++;
                return conn;
            }
        },
        consultas,
        estado
    };
};

test('cancelar un contrato cambia el estado y no borra sus seguimientos', async () => {
    const { db, consultas, estado } = crearDb([{ id_contrato: 7, estado: 'activo' }]);
    const servicio = new ContratoService(new ContratoRepository(), db);

    assert.equal(await servicio.cancelar(7), true);
    assert.ok(!consultas.some((c) => /DELETE/i.test(c.sql)), 'no debe haber DELETE');
    assert.match(consultas[0].sql, /FOR UPDATE/);
    assert.match(consultas[1].sql, /UPDATE contratos SET estado = 'cancelado'/);
    assert.ok(estado.commit && estado.liberada);
});

test('cancelar rechaza un contrato inexistente o ya cancelado', async () => {
    const vacio = crearDb([]);
    await assert.rejects(
        new ContratoService(new ContratoRepository(), vacio.db).cancelar(99),
        /No existe un contrato con ID 99/
    );
    assert.ok(vacio.estado.rollback && vacio.estado.liberada);

    const cancelado = crearDb([{ id_contrato: 7, estado: 'cancelado' }]);
    await assert.rejects(
        new ContratoService(new ContratoRepository(), cancelado.db).cancelar(7),
        /ya se encuentra cancelado/
    );
});

const repoFalso = () => {
    const creados = [];
    return {
        creados,
        crear: async (movimiento) => {
            creados.push(movimiento);
            return creados.length;
        }
    };
};

const ingreso = (idCliente, idContrato) => ({
    tipo: 'ingreso',
    idCliente,
    idContrato,
    categoria: 'pago de contrato',
    monto: 500,
    fecha: '2026-11-02'
});

test('un ingreso se registra si el contrato es del mismo cliente', async () => {
    const { db, estado } = crearDb([{ id_contrato: 1, id_cliente: 1 }]);
    const repo = repoFalso();

    assert.equal(await new FinanzasService(repo, new ContratoRepository(), db).registrarMovimiento(ingreso(1, 1)), 1);
    assert.equal(repo.creados.length, 1);
    assert.ok(estado.commit);
});

test('un ingreso se rechaza si el contrato es de otro cliente', async () => {
    const { db, estado } = crearDb([{ id_contrato: 1, id_cliente: 1 }]);
    const repo = repoFalso();

    await assert.rejects(
        new FinanzasService(repo, new ContratoRepository(), db).registrarMovimiento(ingreso(2, 1)),
        /no pertenece al cliente 2/
    );
    assert.equal(repo.creados.length, 0);
    assert.ok(estado.rollback && estado.liberada);
});

test('un ingreso con un contrato inexistente se rechaza', async () => {
    const { db } = crearDb([]);
    await assert.rejects(
        new FinanzasService(repoFalso(), new ContratoRepository(), db).registrarMovimiento(ingreso(1, 99)),
        /No existe un contrato con ID 99/
    );
});

test('un egreso no consulta contratos', async () => {
    const { db, consultas } = crearDb();
    const repo = repoFalso();

    await new FinanzasService(repo, new ContratoRepository(), db).registrarMovimiento({
        tipo: 'egreso',
        categoria: 'renta del local',
        monto: 3500,
        fecha: '2026-12-01'
    });
    assert.equal(consultas.length, 0);
    assert.equal(repo.creados.length, 1);
});

test('un movimiento inválido se rechaza sin abrir conexión', async () => {
    const { db, estado } = crearDb();
    await assert.rejects(
        new FinanzasService(repoFalso(), new ContratoRepository(), db).registrarMovimiento({
            tipo: 'ingreso',
            monto: 100,
            fecha: '2026-12-01'
        }),
        /Id de cliente y de contrato/
    );
    assert.equal(estado.conexiones, 0);
});
