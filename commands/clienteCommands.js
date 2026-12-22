import inquirer from 'inquirer';
import chalk from 'chalk';
import Table from 'cli-table3';
import ClienteRepository from '../repositories/clienteRepository.js';
import Cliente from '../models/cliente.js';
import { pausar, encabezado } from '../utils/consola.js';

const mostrarMenuCliente = async () => {
    let salir = false;

    while (!salir) {
        encabezado('GESTIÓN DE CLIENTES');

        const { opcion } = await inquirer.prompt([
            {
                type: 'select',
                name: 'opcion',
                message: '¿Qué desea hacer?',
                choices: [
                    { name: `1. ${chalk.cyan('Crear')} un nuevo cliente`, value: 'crear' },
                    { name: `2. ${chalk.cyan('Buscar')} cliente por ID`, value: 'buscar' },
                    { name: `3. ${chalk.cyan('Listar')} todos los clientes`, value: 'listar' },
                    { name: `4. ${chalk.cyan('Actualizar')} cliente`, value: 'actualizar' },
                    { name: `5. ${chalk.cyan('Eliminar')} cliente`, value: 'eliminar' },
                    new inquirer.Separator(),
                    { name: chalk.red('0. Regresar'), value: 'regresar' }
                ]
            }
        ]);

        switch (opcion) {
            case 'crear':
                encabezado('CREACIÓN DE NUEVO CLIENTE');

                const nuevoCliente = await inquirer.prompt([
                    {
                        type: 'input',
                        name: 'nombre',
                        message: 'Ingrese el nombre del cliente: '
                    },
                    {
                        type: 'input',
                        name: 'telefono',
                        message: 'Ingrese el teléfono del cliente: '
                    },
                    {
                        type: 'input',
                        name: 'correo',
                        message: 'Ingrese el correo del cliente: '
                    },
                    {
                        type: 'input',
                        name: 'fechaIngreso',
                        message: 'Ingrese la fecha de ingreso (AAAA-MM-DD): '
                    }
                ]);
                try {
                    const cliente = new Cliente(nuevoCliente);
                    const clienteRepository = new ClienteRepository();
                    const id = await clienteRepository.crear(cliente);
                    console.log(`Cliente creado con ID: ${id}`);
                } catch (error) {
                    console.log(chalk.red(error.message));
                }
                await pausar();
                break;

            case 'buscar':
                encabezado('BÚSQUEDA DE CLIENTE');
                const { idCliente } = await inquirer.prompt([
                    {
                        type: 'number',
                        name: 'idCliente',
                        message: 'Ingrese el ID del cliente: '
                    }
                ]);
                try {
                    const clienteRepository = new ClienteRepository();
                    const clienteHallado = await clienteRepository.buscarPorId(idCliente);
                    console.log(chalk.blue('============ Cliente encontrado ============'));
                    console.log(JSON.stringify(clienteHallado, null, 2));
                }catch(error){
                    console.log(chalk.red(error.message));
                };
                await pausar();
                break;

            case 'listar':
                encabezado('LISTADO DE CLIENTES');

                const clienteRepository = new ClienteRepository();
                const listaClientes = await clienteRepository.listar();


                // 1. Inicializar la tabla definiendo los encabezados con color
                const table = new Table({
                    head: [
                        chalk.cyan.bold('ID'),
                        chalk.cyan.bold('Nombre Completo'),
                        chalk.cyan.bold('Correo Electrónico'),
                        chalk.cyan.bold('Activo')
                    ],
                    chars: {
                        'top': '═', 'top-mid': '╤', 'top-left': '╔', 'top-right': '╗',
                        'bottom': '═', 'bottom-mid': '╧', 'bottom-left': '╚', 'bottom-right': '╝',
                        'left': '║', 'left-mid': '╟', 'mid': '─', 'mid-mid': '┼',
                        'right': '║', 'right-mid': '╢', 'middle': '│'
                    } // Este bloque opcional le da un estilo de bordes dobles muy profesional
                });

                // 2. Recorrer el listado e insertar las filas
                listaClientes.forEach(cliente => {
                    table.push([
                        cliente.id_cliente,
                        cliente.nombre,
                        cliente.correo,
                        cliente.estado
                    ]);
                });

                // 3. Imprimir el resultado final
                console.log(table.toString());
                await pausar();

                break;
            case 'actualizar':
                encabezado('ACTUALIZACIÓN DE CLIENTE');
                const { idClienteUP } = await inquirer.prompt([
                    {
                        type: 'number',
                        name: 'idClienteUP',
                        message: 'Ingrese el ID del cliente a actualizar: '
                    }
                ]);
                const actualizarCliente = await inquirer.prompt([
                    {
                        type: 'input',
                        name: 'nombre',
                        message: 'Ingrese el nombre del cliente: '
                    },
                    {
                        type: 'input',
                        name: 'telefono',
                        message: 'Ingrese el teléfono del cliente: '
                    },
                    {
                        type: 'input',
                        name: 'correo',
                        message: 'Ingrese el correo del cliente: '
                    },
                    {
                        type: 'input',
                        name: 'fechaIngreso',
                        message: 'Ingrese la fecha de ingreso (AAAA-MM-DD): '
                    },
                    {
                        type: 'input',
                        name: 'estado',
                        message: 'Ingrese el estado del cliente: '
                    }
                ]);
                try {
                    const cliente = new Cliente(actualizarCliente)
                    const clienteRepository = new ClienteRepository();
                    await clienteRepository.actualizar(idClienteUP, cliente);
                    const clienteActual = await clienteRepository.buscarPorId(idClienteUP);
                    console.log(chalk.blue('============ Cliente actualizado ==========='));
                    console.log(JSON.stringify(clienteActual, null, 2));
                } catch (error) {
                    console.log(chalk.red(error.message));
                }
                await pausar();
                break;
            case 'eliminar':
                encabezado('ELIMINACIÓN DE CLIENTE');
                const { idClienteDE } = await inquirer.prompt([
                    {
                        type: 'number',
                        name: 'idClienteDE',
                        message: 'Ingrese el ID del cliente: '
                    }
                ]);
                try {
                    const clienteRepository = new ClienteRepository();
                    await clienteRepository.eliminar(idClienteDE);
                    console.log(chalk.blue('============= Cliente eliminado ============'));
                }catch(error){
                    console.log(chalk.red(error.message));
                };
                await pausar();
                break;
            case 'regresar':
                salir = true;
                console.log(chalk.green(`\nRegresando al menu principal...`));
        }
    }
}

export default mostrarMenuCliente;