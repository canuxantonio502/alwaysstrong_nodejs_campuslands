process.env.TZ = 'America/Guatemala';

import { test, mock } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import Cliente from '../models/cliente.js';
import PlanEntrenamiento from '../models/planEntrenamiento.js';
import Contrato from '../models/contrato.js';
import Seguimiento from '../models/seguimiento.js';
import PlanNutricional from '../models/planNutricional.js';
import AlimentoDia from '../models/alimentoDia.js';
import MovimientoFinanciero from '../models/movimientoFinanciero.js';
import ContratoFactory from '../factory/contratoFactory.js';
import { formatoFechaVisible } from '../utils/formatters.js';

// Cada modelo parte de datos válidos; cada caso cambia solo los campos que indica.
const reglas = [
    {
        Modelo: Cliente,
        base: { nombre: 'Ana Lucía', telefono: '55123456', correo: 'ana@example.com', fechaIngreso: '2026-10-05' },
        acepta: [
            { nombre: 'Ana' },
            { nombre: 'a'.repeat(100) },
            { correo: 'ana@correo.com.gt' },
            { correo: 'ana.perez+gym@mail.example.com' },
            { telefono: '+502 5512-3456' },
            { telefono: '5'.repeat(15) },
            { estado: 'activo' },
            { estado: 'inactivo' }
        ],
        rechaza: [
            [{ nombre: '' }, /nombre/],
            [{ nombre: 'Al' }, /nombre/],
            [{ nombre: '   a   ' }, /nombre/],
            [{ nombre: 'a'.repeat(101) }, /nombre/],
            [{ correo: undefined }, /Correo/],
            [{ correo: 'ana@' }, /Correo/],
            [{ correo: 'ana@example' }, /Correo/],
            [{ correo: 'ana@.com' }, /Correo/],
            [{ correo: 'ana@a..com' }, /Correo/],
            [{ correo: `${'a'.repeat(100)}@example.com` }, /Correo/],
            [{ telefono: '1234567' }, /teléfono/],
            [{ telefono: '5'.repeat(16) }, /teléfono/],
            [{ telefono: '5512345a' }, /teléfono/],
            [{ fechaIngreso: '' }, /fecha de ingreso/],
            [{ fechaIngreso: '05/10/2026' }, /fecha de ingreso/],
            [{ estado: '' }, /Estado inválido/],
            [{ estado: 'suspendido' }, /Estado inválido/]
        ]
    },
    {
        Modelo: PlanEntrenamiento,
        base: { nombre: 'Espartano', duracionSemanas: 12, metasFisicas: 'Fuerza', nivel: 'avanzado', precioBase: 500 },
        acepta: [
            { duracionSemanas: 1 },
            { precioBase: 0 },
            { precioBase: 199.99 },
            { nivel: undefined },
            { metasFisicas: '' },
            { metasFisicas: 'a'.repeat(250) }
        ],
        rechaza: [
            [{ nombre: 'ab' }, /nombre/],
            [{ nombre: 'a'.repeat(101) }, /nombre/],
            [{ duracionSemanas: undefined }, /duración/],
            [{ duracionSemanas: 0 }, /duración/],
            [{ duracionSemanas: 1.5 }, /duración/],
            [{ duracionSemanas: '12' }, /duración/],
            [{ metasFisicas: 'a'.repeat(251) }, /metas/],
            [{ nivel: 'experto' }, /nivel/],
            [{ nivel: '' }, /nivel/],
            [{ precioBase: undefined }, /precio/],
            [{ precioBase: -1 }, /precio/],
            [{ precioBase: NaN }, /precio/]
        ]
    },
    {
        Modelo: Contrato,
        base: {
            idCliente: 1,
            idPlan: 2,
            condiciones: 'Mensual',
            precio: 500,
            fechaInicio: '2026-11-02',
            fechaFin: '2027-01-25',
            estado: 'activo'
        },
        acepta: [
            { estado: 'renovado' },
            { estado: 'cancelado' },
            { estado: 'finalizado' },
            { fechaFin: null },
            { fechaInicio: null },
            { fechaFin: '2026-11-02' }
        ],
        rechaza: [
            [{ idCliente: undefined }, /cliente y plan/],
            [{ idPlan: undefined }, /cliente y plan/],
            [{ precio: -1 }, /precio/],
            [{ precio: '500' }, /precio/],
            [{ precio: NaN }, /precio/],
            [{ estado: 'pausado' }, /Estado inválido/],
            [{ fechaInicio: 'abc' }, /Fecha inválida/],
            [{ fechaFin: '2027-02-30' }, /Fecha inválida/],
            [{ fechaFin: '2026-11-01' }, /fecha de inicio/]
        ]
    },
    {
        Modelo: Seguimiento,
        base: {
            idContrato: 1,
            fecha: '2026-11-16',
            peso: 70.5,
            grasaCorporal: 22.4,
            medidas: '',
            fotoUrl: '',
            comentarios: ''
        },
        acepta: [
            { peso: undefined, grasaCorporal: undefined },
            { peso: 30 },
            { peso: 999.99 },
            { grasaCorporal: 2 },
            { grasaCorporal: 99.99 }
        ],
        rechaza: [
            [{ idContrato: undefined }, /contrato/],
            [{ fecha: '' }, /fecha/],
            [{ peso: 29.9 }, /peso/],
            [{ peso: 1000 }, /peso/],
            [{ peso: NaN }, /peso/],
            [{ grasaCorporal: 1.9 }, /grasa/],
            [{ grasaCorporal: 100 }, /grasa/],
            [{ grasaCorporal: NaN }, /grasa/],
            [{ medidas: 'a'.repeat(256) }, /medidas/],
            [{ fotoUrl: 'a'.repeat(256) }, /URL/]
        ]
    },
    {
        Modelo: PlanNutricional,
        base: { idContrato: 1, fechaInicio: '2026-11-02', fechaFin: '2026-11-29' },
        acepta: [{ fechaFin: '' }, { fechaInicio: '' }, { fechaFin: '2026-11-02' }],
        rechaza: [
            [{ idContrato: undefined }, /contrato/],
            [{ fechaFin: '2026-11-01' }, /fecha de inicio/],
            [{ fechaInicio: 'abc' }, /Fecha inválida/],
            [{ fechaFin: '29/11/2026' }, /Fecha inválida/]
        ]
    },
    {
        Modelo: AlimentoDia,
        base: { idPlanNutricional: 1, fecha: '2026-11-16', nombreAlimento: 'Manzana', calorias: 95.5 },
        acepta: [{ calorias: 0 }, { calorias: 9999.99 }, { nombreAlimento: 'a'.repeat(100) }],
        rechaza: [
            [{ idPlanNutricional: undefined }, /Plan Nutricional/],
            [{ fecha: 'ayer' }, /fecha/],
            [{ nombreAlimento: '   ' }, /nombre/],
            [{ nombreAlimento: 'a'.repeat(101) }, /nombre/],
            [{ calorias: undefined }, /calorias/],
            [{ calorias: -1 }, /calorias/],
            [{ calorias: 10000 }, /calorias/],
            [{ calorias: NaN }, /calorias/]
        ]
    },
    {
        Modelo: MovimientoFinanciero,
        base: {
            tipo: 'ingreso',
            idCliente: 1,
            idContrato: 1,
            categoria: 'mensualidad',
            monto: 500,
            fecha: '2026-11-02'
        },
        acepta: [
            { monto: 0.01 },
            { monto: 75.25 },
            { categoria: '' },
            { tipo: 'egreso', idCliente: undefined, idContrato: undefined }
        ],
        rechaza: [
            [{ tipo: undefined }, /tipos permitidos/],
            [{ tipo: 'préstamo' }, /tipos permitidos/],
            [{ idCliente: undefined }, /ingresos deben/],
            [{ idContrato: undefined }, /ingresos deben/],
            [{ tipo: 'egreso' }, /egresos no deben/],
            [{ categoria: 'a'.repeat(51) }, /categoria/],
            [{ monto: 0 }, /monto/],
            [{ monto: undefined }, /monto/],
            [{ monto: NaN }, /monto/],
            [{ fecha: '' }, /fecha/]
        ]
    }
];

for (const { Modelo, base, acepta, rechaza } of reglas) {
    test(`${Modelo.name}: acepta datos válidos y sus límites`, () => {
        for (const cambio of [{}, ...acepta]) {
            assert.doesNotThrow(() => new Modelo({ ...base, ...cambio }), `debía aceptar ${JSON.stringify(cambio)}`);
        }
    });

    test(`${Modelo.name}: rechaza cada dato inválido con su mensaje`, () => {
        for (const [cambio, mensaje] of rechaza) {
            const [campo, valor] = Object.entries(cambio)[0];
            assert.throws(
                () => new Modelo({ ...base, ...cambio }),
                mensaje,
                `${campo} = ${String(valor).slice(0, 30)}`
            );
        }
    });
}

test('ContratoFactory arma el contrato con las fechas, el precio y las condiciones del plan', () => {
    // 23:30 del 14 de diciembre en Guatemala: en UTC ya es día 15.
    mock.timers.enable({ apis: ['Date'], now: new Date('2026-12-15T05:30:00Z') });
    try {
        const contrato = ContratoFactory.crearDesdeAsociacion(
            { id_cliente: 4 },
            { id_plan: 2, nombre: 'Espartano', nivel: 'avanzado', precio_base: '750.50', duracion_semanas: 6 }
        );
        assert.equal(formatoFechaVisible(contrato.fechaInicio), '2026-12-14');
        assert.equal(formatoFechaVisible(contrato.fechaFin), '2027-01-25');
        assert.equal(contrato.precio, 750.5);
        assert.equal(contrato.condiciones, 'Espartano - Nivel avanzado');
        assert.deepEqual([contrato.idCliente, contrato.idPlan, contrato.estado], [4, 2, 'activo']);
    } finally {
        mock.timers.reset();
    }
});

test('la columna telefono guarda el teléfono más largo que acepta la app', () => {
    const ddl = fs.readFileSync(new URL('../sql/ddl.sql', import.meta.url), 'utf8');
    const ancho = Number(ddl.match(/telefono VARCHAR\((\d+)\)/)[1]);
    const cliente = { nombre: 'Ana Lucía', correo: 'ana@example.com', fechaIngreso: '2026-10-05' };
    assert.doesNotThrow(() => new Cliente({ ...cliente, telefono: '5'.repeat(ancho) }));
    assert.throws(() => new Cliente({ ...cliente, telefono: '5'.repeat(ancho + 1) }), /teléfono/);
});
