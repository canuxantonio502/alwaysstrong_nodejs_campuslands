import { test } from 'node:test';
import assert from 'node:assert/strict';
import { encabezado, lineaCentrada } from '../utils/consola.js';
import { formatoMoneda } from '../utils/formatters.js';
import { esEmailValido, esTelefonoValido } from '../utils/validators.js';
import Cliente from '../models/cliente.js';

// Quita los colores de chalk para comparar solo el texto.
const sinColor = (texto) => texto.replace(/\x1b\[[0-9;]*m/g, '');

const capturar = (fn) => {
    const lineas = [];
    const { log, clear } = console;
    console.log = (texto) => lineas.push(sinColor(String(texto)));
    console.clear = () => {};
    try {
        fn();
    } finally {
        console.log = log;
        console.clear = clear;
    }
    return lineas;
};

test('encabezado dibuja lo mismo que los bloques que antes se escribían a mano', () => {
    assert.deepEqual(
        capturar(() => encabezado('GESTIÓN DE CLIENTES')),
        [
            '============================================',
            '=             GYM ALWAYS STRONG            =',
            '=------------------------------------------=',
            '=            GESTIÓN DE CLIENTES           =',
            '============================================'
        ]
    );
});

test('encabezado sin título dibuja el del menú principal', () => {
    assert.deepEqual(
        capturar(() => encabezado()),
        [
            '============================================',
            '=             GYM ALWAYS STRONG            =',
            '============================================'
        ]
    );
});

test('lineaCentrada mantiene el ancho y recorta títulos demasiado largos', () => {
    assert.equal(lineaCentrada('REPORTE NUTRICIONAL SEMANAL'), '=        REPORTE NUTRICIONAL SEMANAL       =');
    assert.equal(lineaCentrada('X'.repeat(60)).length, 44);
});

test('formatoMoneda muestra quetzales con dos decimales, también con texto de MySQL', () => {
    assert.equal(formatoMoneda('500.00'), 'Q500.00');
    assert.equal(formatoMoneda(620.5), 'Q620.50');
    assert.equal(formatoMoneda(null), 'Q0.00');
});

test('Cliente usa las mismas reglas de correo y teléfono que validators.js', () => {
    assert.ok(esEmailValido('ana.morales@example.com'));
    assert.ok(!esEmailValido('ana@'));
    assert.ok(esTelefonoValido('5512-3456'));
    assert.ok(!esTelefonoValido('123'));

    const datos = {
        nombre: 'Ana Lucía',
        telefono: '55123456',
        correo: 'ana.morales@example.com',
        fechaIngreso: '2026-10-05'
    };
    assert.doesNotThrow(() => new Cliente(datos));
    assert.throws(() => new Cliente({ ...datos, correo: 'ana@' }), /Correo/);
    assert.throws(() => new Cliente({ ...datos, telefono: '123' }), /teléfono/);
});
