import inquirer from 'inquirer';
import chalk from 'chalk';
import Table from 'cli-table3';
import ContratoService from '../services/contratoService.js';
import { formatoFechaVisible, formatoMoneda } from '../utils/formatters.js';
import { pausar, encabezado } from '../utils/consola.js';

const mostrarMenuContratos = async () => {
    let salir = false;
    const contratoService = new ContratoService();

    while (!salir) {
        encabezado('GESTIÓN DE CONTRATOS');

        const { opcion } = await inquirer.prompt([
            {
                type: 'select',
                name: 'opcion',
                message: '¿Qué desea hacer?',
                choices: [
                    { name: `1. ${chalk.cyan('Buscar')} contrato por ID`, value: 'buscar' },
                    { name: `2. ${chalk.cyan('Listar')} todos los contratos`, value: 'listar' },
                    { name: `3. ${chalk.cyan('Actualizar')} contrato`, value: 'actualizar' },
                    { name: `4. ${chalk.cyan('Cancelar')} contrato`, value: 'eliminar' },
                    new inquirer.Separator(),
                    { name: chalk.red('0. Regresar'), value: 'regresar' }
                ]
            }
        ]);

        switch (opcion) {
            case 'buscar':
                encabezado('BÚSQUEDA DE CONTRATO');
                const { idContrato } = await inquirer.prompt([
                    {
                        type: 'number',
                        name: 'idContrato',
                        message: 'Ingrese el ID del contrato: '
                    }
                ]);
                try {
                    const contratoHallado = await contratoService.buscarPorId(idContrato);
                    console.log(chalk.blue('============ Contrato encontrado ==========='));
                    console.log(JSON.stringify(contratoHallado, null, 2));
                } catch (error) {
                    console.log(chalk.red(error.message));
                }
                await pausar();
                break;

            case 'listar':
                encabezado('LISTADO DE CONTRATOS');

                const listaContratos = await contratoService.listar();

                // 1. Inicializar la tabla definiendo los encabezados con color
                const table = new Table({
                    head: [
                        chalk.cyan.bold('id_contrato'),
                        chalk.cyan.bold('id_cliente'),
                        chalk.cyan.bold('id_plan'),
                        chalk.cyan.bold('condiciones'),
                        chalk.cyan.bold('precio'),
                        chalk.cyan.bold('fecha_fin'),
                        chalk.cyan.bold('estado')
                    ],
                    chars: {
                        top: '═',
                        'top-mid': '╤',
                        'top-left': '╔',
                        'top-right': '╗',
                        bottom: '═',
                        'bottom-mid': '╧',
                        'bottom-left': '╚',
                        'bottom-right': '╝',
                        left: '║',
                        'left-mid': '╟',
                        mid: '─',
                        'mid-mid': '┼',
                        right: '║',
                        'right-mid': '╢',
                        middle: '│'
                    } // Este bloque opcional le da un estilo de bordes dobles muy profesional
                });

                // 2. Recorrer el listado e insertar las filas
                listaContratos.forEach((contrato) => {
                    table.push([
                        contrato.id_contrato,
                        contrato.id_cliente,
                        contrato.id_plan,
                        contrato.condiciones,
                        formatoMoneda(contrato.precio),
                        formatoFechaVisible(contrato.fecha_fin),
                        contrato.estado
                    ]);
                });

                // 3. Imprimir el resultado final
                console.log(table.toString());

                await pausar();
                break;

            case 'actualizar':
                encabezado('ACTUALIZACIÓN DE CONTRATO');
                const { idContratoUP } = await inquirer.prompt([
                    {
                        type: 'number',
                        name: 'idContratoUP',
                        message: 'Ingrese el ID del contrato a actualizar: '
                    }
                ]);
                const actualizarContrato = await inquirer.prompt([
                    {
                        type: 'input',
                        name: 'fechaFin',
                        message: 'Nueva fecha fin (AAAA-MM-DD, ENTER para no cambiarla): '
                    },
                    {
                        type: 'input',
                        name: 'estado',
                        message: 'Nuevo estado del contrato (ENTER para no cambiarlo): '
                    }
                ]);
                try {
                    const contratoActual = await contratoService.actualizar(idContratoUP, actualizarContrato);
                    console.log(chalk.blue('============ Contrato actualizado ==========='));
                    console.log(JSON.stringify(contratoActual, null, 2));
                } catch (error) {
                    console.log(chalk.red(error.message));
                }
                await pausar();
                break;
            case 'eliminar':
                encabezado('CANCELACIÓN DE CONTRATO');
                const { idContratoDE } = await inquirer.prompt([
                    {
                        type: 'number',
                        name: 'idContratoDE',
                        message: 'Ingrese el ID del contrato: '
                    }
                ]);
                try {
                    await contratoService.cancelar(idContratoDE);
                    console.log(chalk.blue('============== Contrato cancelado =============='));
                } catch (error) {
                    console.log(chalk.red(error.message));
                }
                await pausar();
                break;
            case 'regresar':
                salir = true;
                console.log(chalk.green(`\nRegresando al menu principal...`));
        }
    }
};

export default mostrarMenuContratos;
