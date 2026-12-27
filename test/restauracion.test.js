process.env.TZ = 'America/Guatemala';

import { test } from 'node:test';
import assert from 'node:assert/strict';
import BackupRepository from '../repositories/backupRepository.js';
import RestoreService from '../services/restoreService.js';

// Columnas de sql/ddl.sql, como las devuelve DESCRIBE.
const ESQUEMA = {
    clientes: {
        id_cliente: 'int',
        nombre: 'varchar(100)',
        telefono: 'varchar(11)',
        correo: 'varchar(100)',
        fecha_ingreso: 'date',
        estado: "enum('activo','inactivo')"
    },
    planes_entrenamiento: {
        id_plan: 'int',
        nombre: 'varchar(100)',
        duracion_semanas: 'int',
        metas_fisicas: 'varchar(250)',
        nivel: 'enum',
        precio_base: 'decimal(10,2)'
    },
    contratos: {
        id_contrato: 'int',
        id_cliente: 'int',
        id_plan: 'int',
        condiciones: 'text',
        precio: 'decimal(10,2)',
        fecha_inicio: 'date',
        fecha_fin: 'date',
        estado: 'enum'
    },
    seguimientos: {
        id_seguimiento: 'int',
        id_contrato: 'int',
        fecha: 'date',
        peso: 'decimal(5,2)',
        grasa_corporal: 'decimal(5,2)',
        medidas: 'varchar(255)',
        foto_url: 'varchar(255)',
        comentarios: 'text'
    },
    planes_nutricionales: { id_plan_nutricional: 'int', id_contrato: 'int', fecha_inicio: 'date', fecha_fin: 'date' },
    alimentos_dia: {
        id_alimento: 'int',
        id_plan_nutricional: 'int',
        fecha: 'date',
        nombre_alimento: 'varchar(100)',
        calorias: 'decimal(6,2)'
    },
    movimientos_financieros: {
        id_movimiento: 'int',
        id_cliente: 'int',
        id_contrato: 'int',
        tipo: 'enum',
        categoria: 'varchar(50)',
        monto: 'decimal(10,2)',
        fecha: 'date'
    }
};

// Conexión falsa que anota cada consulta y responde DESCRIBE con el esquema de arriba.
const crearPoolFalso = ({ fallaEn } = {}) => {
    const consultas = [];
    const estado = { commit: false, rollback: false, liberada: false };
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
            if (fallaEn && sql.startsWith(fallaEn)) {
                const error = new Error('Cannot add or update a child row: a foreign key constraint fails');
                error.code = 'ER_NO_REFERENCED_ROW_2';
                throw error;
            }
            const tabla = sql.match(/^DESCRIBE `(\w+)`/)?.[1];
            if (tabla) return [Object.entries(ESQUEMA[tabla]).map(([Field, Type]) => ({ Field, Type }))];
            return [{ affectedRows: 1 }];
        }
    };
    return { pool: { getConnection: async () => conn }, consultas, estado };
};

const TODAS = [
    'clientes',
    'planes_entrenamiento',
    'contratos',
    'seguimientos',
    'planes_nutricionales',
    'alimentos_dia',
    'movimientos_financieros'
];

test('obtenerDependientes incluye las tablas que dependen de forma indirecta', () => {
    const repo = new BackupRepository(crearPoolFalso().pool);
    assert.deepEqual(repo.obtenerDependientes('clientes'), [
        'contratos',
        'seguimientos',
        'planes_nutricionales',
        'alimentos_dia',
        'movimientos_financieros'
    ]);
    assert.deepEqual(repo.obtenerDependientes('planes_nutricionales'), ['alimentos_dia']);
    assert.deepEqual(repo.obtenerDependientes('seguimientos'), []);
});

test('la restauración no apaga las claves foráneas y respeta el orden de borrado e inserción', async () => {
    const { pool, consultas, estado } = crearPoolFalso();
    const repo = new BackupRepository(pool);
    const datos = {
        clientes: [{ id_cliente: 1, nombre: 'Ana' }],
        contratos: [{ id_contrato: 1, id_cliente: 1, id_plan: 1, precio: '250.00' }]
    };

    await repo.restaurarColecciones(datos, TODAS);

    assert.ok(!consultas.some((c) => /FOREIGN_KEY_CHECKS/.test(c.sql)));
    const borrados = consultas.filter((c) => c.sql.startsWith('DELETE')).map((c) => c.sql.match(/`(\w+)`/)[1]);
    assert.deepEqual(borrados, [...TODAS].reverse());
    const inserciones = consultas.filter((c) => c.sql.startsWith('INSERT')).map((c) => c.sql.match(/`(\w+)`/)[1]);
    assert.deepEqual(inserciones, ['clientes', 'contratos']);
    assert.ok(estado.commit && estado.liberada);
});

test('un texto que empieza con una fecha no se recorta; las columnas DATE sí se normalizan', async () => {
    const { pool, consultas } = crearPoolFalso();
    const repo = new BackupRepository(pool);
    const comentario = '2026-09-25 subió de peso después de las vacaciones';

    await repo.restaurarColecciones(
        {
            seguimientos: [
                { id_seguimiento: 1, id_contrato: 1, fecha: '2026-09-25T06:00:00.000Z', comentarios: comentario }
            ]
        },
        ['seguimientos']
    );

    const insercion = consultas.find((c) => c.sql.startsWith('INSERT'));
    assert.deepEqual(insercion.valores, [1, 1, '2026-09-25', comentario]);
});

test('la restauración rechaza columnas que no existen, antes de meterlas en el SQL', async () => {
    const { pool, consultas, estado } = crearPoolFalso();
    const repo = new BackupRepository(pool);

    await assert.rejects(
        repo.restaurarColecciones(
            { clientes: [{ id_cliente: 1, 'nombre`) VALUES (1); DROP TABLE clientes; --': 'x' }] },
            TODAS
        ),
        /campos que no existen/
    );
    assert.ok(!consultas.some((c) => c.sql.startsWith('INSERT')));
    assert.ok(estado.rollback && estado.liberada);
});

test('la restauración rechaza tablas que no son del proyecto', async () => {
    const repo = new BackupRepository(crearPoolFalso().pool);
    await assert.rejects(repo.restaurarColecciones({}, ['usuarios']), /no se puede restaurar/);
});

const respaldo = (colecciones) => ({ colecciones, datos: Object.fromEntries(colecciones.map((c) => [c, []])) });

test('validarSeleccion pide incluir las tablas que dependen de la elegida', () => {
    const servicio = new RestoreService(new BackupRepository(crearPoolFalso().pool));

    const errores = servicio.validarSeleccion(respaldo(TODAS), ['clientes']);
    assert.equal(errores.length, 1);
    assert.match(errores[0], /restaurar 'clientes' también hay que restaurar contratos/);

    assert.deepEqual(servicio.validarSeleccion(respaldo(TODAS), TODAS), []);
    assert.deepEqual(servicio.validarSeleccion(respaldo(TODAS), ['seguimientos', 'alimentos_dia']), []);
});

test('validarSeleccion avisa cuando el archivo parcial no trae las dependientes', () => {
    const servicio = new RestoreService(new BackupRepository(crearPoolFalso().pool));
    const [error] = servicio.validarSeleccion(respaldo(['clientes']), ['clientes']);
    assert.match(error, /El archivo no incluye: contratos/);
});

test('ejecutarRestauracion no toca la base si la selección dejaría registros huérfanos', async () => {
    const { pool, consultas } = crearPoolFalso();
    const servicio = new RestoreService(new BackupRepository(pool));

    await assert.rejects(servicio.ejecutarRestauracion(respaldo(TODAS), ['contratos']), /también hay que restaurar/);
    assert.equal(consultas.length, 0);
});

test('ejecutarRestauracion traduce el error de clave foránea de MySQL', async () => {
    const { pool, estado } = crearPoolFalso({ fallaEn: 'INSERT INTO `seguimientos`' });
    const servicio = new RestoreService(new BackupRepository(pool));
    const datos = {
        colecciones: ['seguimientos'],
        datos: { seguimientos: [{ id_seguimiento: 1, id_contrato: 99, fecha: '2026-09-25' }] }
    };

    await assert.rejects(servicio.ejecutarRestauracion(datos), /apuntan a datos que no existen/);
    assert.ok(estado.rollback);
});
