import inquirer from 'inquirer';
import chalk from 'chalk';
import Table from 'cli-table3';
import SeguimientoService from '../services/seguimientoService.js';
import { formatoFechaVisible } from '../utils/formatters.js';
import { pausar, encabezado } from '../utils/consola.js';

const mostrarMenuSeguimiento = async () => {
    let salir = false;
    const seguimientoService = new SeguimientoService();

    while (!salir) {
        encabezado('GESTIÓN DE SEGUIMIENTOS');
        const { opcion } = await inquirer.prompt([
            {
                type: 'select',
                name: 'opcion',
                message: '¿Qué desea hacer?',
                loop: false,
                choices: [
                    { name: `1. ${chalk.cyan('Registrar')} avance semanal`, value: 'crear' },
                    { name: `2. ${chalk.cyan('Ver')} progreso cronológico de un contrato`, value: 'listar' },
                    { name: `3. ${chalk.red('Eliminar')} un registro`, value: 'eliminar' },
                    new inquirer.Separator(),
                    { name: chalk.red('0. Regresar'), value: 'regresar' }
                ]
            }
        ]);

        switch (opcion) {
            case 'crear': {
                encabezado('REGISTRO DE AVANCE');
                const { idContrato } = await inquirer.prompt([
                    { type: 'number', name: 'idContrato', message: 'ID del contrato: ' }
                ]);

                // Se revisa el contrato antes de pedir los datos del avance
                try {
                    await seguimientoService.verificarContratoActivo(idContrato);

                    const datos = await inquirer.prompt([
                        { type: 'input', name: 'fecha', message: 'Fecha (AAAA-MM-DD): ' },
                        { type: 'number', step: 'any', name: 'peso', message: 'Peso (kg): ' },
                        { type: 'number', step: 'any', name: 'grasaCorporal', message: 'Grasa corporal (%): ' },
                        { type: 'input', name: 'medidas', message: 'Medidas adicionales: ' },
                        { type: 'input', name: 'fotoUrl', message: 'Enlace a foto (opcional): ' },
                        { type: 'input', name: 'comentarios', message: 'Comentarios: ' }
                    ]);

                    const id = await seguimientoService.registrar({ ...datos, idContrato });
                    console.log(chalk.green(`Avance registrado con ID: ${id}`));
                } catch (error) {
                    console.log(chalk.red(error.message));
                }
                await pausar();
                break;
            }

            case 'listar': {
                encabezado('PROCESO CRONOLÓGICO');
                const { idContrato } = await inquirer.prompt([
                    { type: 'number', name: 'idContrato', message: 'ID del contrato: ' }
                ]);
                const delContrato = await seguimientoService.listarPorContrato(idContrato);

                const table = new Table({
                    head: [
                        chalk.cyan.bold('Fecha'),
                        chalk.cyan.bold('Peso'),
                        chalk.cyan.bold('Grasa %'),
                        chalk.cyan.bold('Comentarios')
                    ]
                });
                delContrato.forEach((s) =>
                    table.push([formatoFechaVisible(s.fecha), s.peso, s.grasa_corporal, s.comentarios])
                );
                console.log(table.toString());
                await pausar();
                break;
            }

            case 'eliminar': {
                encabezado('ELIMINAR REGISTRO');
                const { idSeguimiento } = await inquirer.prompt([
                    { type: 'number', name: 'idSeguimiento', message: 'ID del registro a eliminar: ' }
                ]);
                try {
                    await seguimientoService.eliminar(idSeguimiento);
                    console.log(chalk.green('Registro eliminado.'));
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

export default mostrarMenuSeguimiento;
