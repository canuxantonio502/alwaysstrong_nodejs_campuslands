import inquirer from 'inquirer';
import chalk from 'chalk';
import Table from 'cli-table3';
import FinanzasService from '../services/finanzasService.js';
import { formatoFechaVisible, formatoMoneda } from '../utils/formatters.js';
import { pausar, encabezado } from '../utils/consola.js';

const mostrarMenuFinanzas = async () => {
    let salir = false;
    const finanzasService = new FinanzasService();

    while (!salir) {
        encabezado('GESTIÓN DE MOVIMIENTOS');
        const { opcion } = await inquirer.prompt([
            {
                type: 'select',
                name: 'opcion',
                message: '¿Qué desea hacer?',
                loop: false,
                choices: [
                    { name: `1. Registrar ${chalk.green('ingreso')}`, value: 'ingreso' },
                    { name: `2. Registrar ${chalk.red('egreso')}`, value: 'egreso' },
                    { name: `3. ${chalk.cyan('Listar')} movimientos`, value: 'listar' },
                    { name: `4. Balance por ${chalk.cyan('cliente')}`, value: 'balanceCliente' },
                    { name: `5. Balance por ${chalk.cyan('rango de fechas')}`, value: 'balanceFecha' },
                    new inquirer.Separator(),
                    { name: chalk.red('0. Regresar'), value: 'regresar' }
                ]
            }
        ]);

        switch (opcion) {
            case 'ingreso': {
                encabezado('REGISTRO DE INGRESO');
                const datos = await inquirer.prompt([
                    { type: 'number', name: 'idCliente', message: 'ID del cliente: ' },
                    { type: 'number', name: 'idContrato', message: 'ID del contrato: ' },
                    { type: 'input', name: 'categoria', message: 'Categoría (mensualidad, sesión individual...): ' },
                    { type: 'number', step: 'any', name: 'monto', message: 'Monto: ' },
                    { type: 'input', name: 'fecha', message: 'Fecha (AAAA-MM-DD): ' }
                ]);
                try {
                    const id = await finanzasService.registrarMovimiento({ ...datos, tipo: 'ingreso' });
                    console.log(chalk.green(`Ingreso registrado con ID: ${id}`));
                } catch (error) {
                    console.log(chalk.red(error.message));
                }
                await pausar();
                break;
            }

            case 'egreso': {
                encabezado('REGISTRO DE EGRESO');
                const datos = await inquirer.prompt([
                    {
                        type: 'input',
                        name: 'categoria',
                        message: 'Categoría (suplementos, servicios, gastos operativos...): '
                    },
                    { type: 'number', step: 'any', name: 'monto', message: 'Monto: ' },
                    { type: 'input', name: 'fecha', message: 'Fecha (AAAA-MM-DD): ' }
                ]);
                try {
                    // Un egreso NO lleva idCliente ni idContrato (regla del modelo)
                    const id = await finanzasService.registrarMovimiento({ ...datos, tipo: 'egreso' });
                    console.log(chalk.green(`Egreso registrado con ID: ${id}`));
                } catch (error) {
                    console.log(chalk.red(error.message));
                }
                await pausar();
                break;
            }

            case 'listar': {
                encabezado('LISTADO DE MOVIMIENTOS');
                const movimientos = await finanzasService.listar();
                const table = new Table({
                    head: [
                        chalk.cyan.bold('ID'),
                        chalk.cyan.bold('Tipo'),
                        chalk.cyan.bold('Categoría'),
                        chalk.cyan.bold('Monto'),
                        chalk.cyan.bold('Fecha'),
                        chalk.cyan.bold('Cliente'),
                        chalk.cyan.bold('Contrato')
                    ]
                });
                movimientos.forEach((m) =>
                    table.push([
                        m.id_movimiento,
                        m.tipo === 'ingreso' ? chalk.green(m.tipo) : chalk.red(m.tipo),
                        m.categoria,
                        formatoMoneda(m.monto),
                        formatoFechaVisible(m.fecha),
                        m.id_cliente ?? '-',
                        m.id_contrato ?? '-'
                    ])
                );
                console.log(table.toString());
                await pausar();
                break;
            }

            case 'balanceCliente': {
                encabezado('BALANCE POR CLIENTE');
                const { idCliente } = await inquirer.prompt([
                    {
                        type: 'number',
                        name: 'idCliente',
                        message: 'ID del cliente: '
                    }
                ]);
                const balance = await finanzasService.balancePorCliente(idCliente);
                console.log(chalk.blue(`Ingresos: ${formatoMoneda(balance.total_ingresos)}`));
                console.log(chalk.blue(`Egresos:  ${formatoMoneda(balance.total_egresos)}`));
                const color = (balance.balance ?? 0) >= 0 ? chalk.green : chalk.red;
                console.log(color(`Balance:  ${formatoMoneda(balance.balance)}`));
                await pausar();
                break;
            }

            case 'balanceFecha': {
                encabezado('BALANCE POR FECHA');
                const { desde, hasta } = await inquirer.prompt([
                    {
                        type: 'input',
                        name: 'desde',
                        message: 'Desde (AAAA-MM-DD): '
                    },
                    {
                        type: 'input',
                        name: 'hasta',
                        message: 'Hasta (AAAA-MM-DD): '
                    }
                ]);
                // Una fecha mal escrita lanza un error; sin el try, cerraría la app entera.
                try {
                    const balance = await finanzasService.balancePorFecha(desde, hasta);
                    console.log(chalk.blue(`Ingresos: ${formatoMoneda(balance.total_ingresos)}`));
                    console.log(chalk.blue(`Egresos:  ${formatoMoneda(balance.total_egresos)}`));
                    const color = (balance.balance ?? 0) >= 0 ? chalk.green : chalk.red;
                    console.log(color(`Balance:  ${formatoMoneda(balance.balance)}`));
                } catch (error) {
                    console.log(chalk.red(error.message));
                }
                await pausar();
                break;
            }

            case 'regresar':
                salir = true;
                console.log(chalk.green('\nRegresando al menu principal...'));
        }
    }
};

export default mostrarMenuFinanzas;
