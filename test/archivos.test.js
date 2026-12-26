process.env.TZ = 'America/Guatemala';

import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import ExportService from '../services/exportService.js';
import BackupService from '../services/backupService.js';
import BackupRepository from '../repositories/backupRepository.js';

// Los servicios escriben en la carpeta actual: se usa una temporal para no tocar exports/ ni backups/.
const carpetaOriginal = process.cwd();
let carpeta;
before(async () => {
    carpeta = await fs.mkdtemp(path.join(os.tmpdir(), 'alwaysstrong-'));
    process.chdir(carpeta);
});
after(async () => {
    process.chdir(carpetaOriginal);
    await fs.rm(carpeta, { recursive: true, force: true });
});

const leerJson = async (ruta) => JSON.parse(await fs.readFile(ruta, 'utf8'));

const maria = {
    id_cliente: 1,
    nombre: 'María José López',
    telefono: '55123456',
    correo: 'maria@example.com',
    fecha_ingreso: new Date(2026, 9, 5),
    estado: 'activo'
};
const crearExport = () =>
    new ExportService({
        clienteRepository: {
            buscarPorId: async (id) => (id === 1 ? maria : null),
            buscarPorNombre: async (nombre) => (maria.nombre.includes(nombre) ? [maria] : [])
        },
        contratoRepository: {
            listar: async () => [
                { id_contrato: 1, id_cliente: 1, id_plan: 2 },
                { id_contrato: 9, id_cliente: 5, id_plan: 2 }
            ]
        },
        planRepository: { buscarPorId: async (id) => ({ id_plan: id, nombre: 'Espartano' }) },
        seguimientoRepository: {
            listar: async () => [
                { id_seguimiento: 3, id_contrato: 1, fecha: new Date(2026, 10, 16) },
                { id_seguimiento: 8, id_contrato: 9, fecha: new Date(2026, 10, 3) },
                { id_seguimiento: 1, id_contrato: 1, fecha: new Date(2026, 10, 2) }
            ]
        },
        nutricionRepository: {
            listarPlanesPorContrato: async (id) => [{ id_plan_nutricional: 1, id_contrato: id }],
            listarAlimentosPorPlan: async () => [{ nombre_alimento: 'Manzana', calorias: '95.50' }]
        }
    });

test('exportar guarda solo los datos del cliente, en orden cronológico', async () => {
    const resultado = await crearExport().generarRespaldoProgreso('1');
    assert.equal(path.basename(resultado.ruta), 'cliente_maria_jose_lopez_progreso.json');
    assert.deepEqual([resultado.totalContratos, resultado.totalAvances, resultado.totalPlanesNutricionales], [1, 2, 1]);

    const datos = await leerJson(resultado.ruta);
    assert.equal(datos.cliente.nombre, 'María José López');
    assert.deepEqual(
        datos.avancesFisicos.map((a) => a.idSeguimiento),
        [1, 3]
    );
    assert.equal(datos.planesEntrenamiento[0].plan.nombre, 'Espartano');
    assert.equal(datos.nutricion[0].alimentos[0].nombreAlimento, 'Manzana');
});

test('exportar busca por ID o por nombre y avisa si no encuentra al cliente', async () => {
    const servicio = crearExport();
    assert.match((await servicio.generarRespaldoProgreso('María')).ruta, /maria_jose_lopez/);
    await assert.rejects(servicio.generarRespaldoProgreso('99'), /No existe un cliente con ID 99/);
    await assert.rejects(servicio.generarRespaldoProgreso('Pedro'), /ningún cliente con nombre "Pedro"/);
});

const crearBackup = () => {
    const repo = new BackupRepository();
    repo.obtenerDatosColeccion = async (coleccion) =>
        coleccion === 'clientes' ? [{ id_cliente: 1 }, { id_cliente: 2 }] : [{ id: 1 }];
    return new BackupService(repo);
};

test('el respaldo completo incluye las siete tablas y cuenta los registros', async () => {
    const resultado = await crearBackup().generarBackup();
    const { metadata, colecciones, datos } = await leerJson(resultado.ruta);
    assert.equal(resultado.tipo, 'completo');
    assert.equal(colecciones.length, 7);
    assert.equal(metadata.totalRegistros, 8);
    assert.equal(datos.clientes.length, 2);
});

test('el respaldo parcial ordena las tablas y no sobrescribe otro del mismo segundo', async () => {
    const servicio = crearBackup();
    const uno = await servicio.generarBackup({ colecciones: ['contratos', 'clientes'] });
    const dos = await servicio.generarBackup({ colecciones: ['contratos', 'clientes'] });
    assert.equal(uno.tipo, 'parcial');
    assert.deepEqual(uno.colecciones, ['clientes', 'contratos']);
    assert.notEqual(uno.ruta, dos.ruta);
    await assert.rejects(
        servicio.generarBackup({ colecciones: ['usuarios'] }),
        /"usuarios" no es una colección válida/
    );
});
