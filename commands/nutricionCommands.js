import inquirer from 'inquirer';
import chalk from 'chalk';
import Table from 'cli-table3';
import NutricionRepository from '../repositories/nutricionRepository.js';
import NutricionService from '../services/nutricionService.js';
import PlanNutricional from '../models/planNutricional.js';
import { formatoFechaVisible } from '../utils/formatters.js';
import { pausar, encabezado } from '../utils/consola.js';

const mostrarMenuNutricion = async () => {
    let salir = false;

    while (!salir) {
        encabezado('GESTIÓN DE NUTRICIÓN');
        const { opcion } = await inquirer.prompt([
            {
                type: 'select',
                name: 'opcion',
                message: '¿Qué desea hacer?',
                loop: false,
                choices: [
                    { name: `1. ${chalk.cyan('Crear')} plan nutricional`, value: 'crearPlan' },
                    { name: `2. ${chalk.cyan('Registrar')} alimento del día`, value: 'crearAlimento' },
                    { name: `3. ${chalk.cyan('Reporte')} nutricional semanal`, value: 'reporte' },
                    new inquirer.Separator(),
                    { name: chalk.red('0. Regresar'), value: 'regresar' }
                ]
            }
        ]);

        switch (opcion) {
            case 'crearPlan': {
                encabezado('CREAR PLAN NUTRICIONAL');
                const datos = await inquirer.prompt([
                    {
                        type: 'number',
                        name: 'idContrato',
                        message: 'ID del contrato: '
                    },
                    {
                        type: 'input',
                        name: 'fechaInicio',
                        message: 'Fecha inicio (AAAA-MM-DD): '
                    },
                    {
                        type: 'input',
                        name: 'fechaFin',
                        message: 'Fecha fin (AAAA-MM-DD): '
                    }
                ]);
                try {
                    const plan = new PlanNutricional(datos);
                    const nutricionRepository = new NutricionRepository();
                    const id = await nutricionRepository.crearPlan(plan);
                    console.log(chalk.green(`Plan nutricional creado con ID: ${id}`));
                } catch (error) {
                    console.log(chalk.red(error.message));
                }
                await pausar();
                break;
            }

            case 'crearAlimento': {
                encabezado('REGISTRAR ALIMENTO');
                const datos = await inquirer.prompt([
                    {
                        type: 'number',
                        name: 'idPlanNutricional',
                        message: 'ID del plan nutricional: '
                    },
                    {
                        type: 'input',
                        name: 'fecha',
                        message: 'Fecha (AAAA-MM-DD): '
                    },
                    {
                        type: 'input',
                        name: 'nombreAlimento',
                        message: 'Nombre del alimento: '
                    },
                    {
                        type: 'number',
                        name: 'calorias',
                        message: 'Calorías estimadas: '
                    }
                ]);
                try {
                    const nutricionService = new NutricionService();
                    const id = await nutricionService.registrarAlimento(datos);
                    console.log(chalk.green(`Alimento registrado con ID: ${id}`));
                } catch (error) {
                    console.log(chalk.red(error.message));
                }
                await pausar();
                break;
            }

            case 'reporte': {
                encabezado('REPORTE NUTRICIONAL SEMANAL');
                const datos = await inquirer.prompt([
                    {
                        type: 'number',
                        name: 'idPlanNutricional',
                        message: 'ID del plan nutricional: '
                    },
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
                    const nutricionRepository = new NutricionRepository();
                    const filas = await nutricionRepository.reporteSemanal(datos.idPlanNutricional, datos.desde, datos.hasta);

                    if (!filas.length) {
                        console.log(chalk.yellow('No hay registros de alimentos para ese rango.'));
                    } else {
                        const table = new Table({ head: [chalk.cyan.bold('Fecha'), chalk.cyan.bold('Calorías del día')] });
                        filas.forEach(f => table.push([formatoFechaVisible(f.fecha), f.total_calorias]));
                        console.log(table.toString());
                        const promedio = filas.reduce((sum, f) => sum + Number(f.total_calorias), 0) / filas.length;
                        console.log(chalk.blue(`Promedio diario: ${promedio.toFixed(2)} kcal`));
                    }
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

export default mostrarMenuNutricion;