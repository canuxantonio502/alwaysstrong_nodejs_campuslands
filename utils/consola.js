import inquirer from 'inquirer';
import chalk from 'chalk';

// Ancho interior del recuadro, entre los dos '='.
const ANCHO = 42;

export const pausar = async () => {
    console.log('\n');
    await inquirer.prompt([
        { type: 'input', name: 'enter', message: `Presiona ${chalk.green('ENTER')} para continuar...` }
    ]);
};

// Centra el texto dentro del recuadro; si sobra un espacio, va a la izquierda,
// igual que los encabezados que antes se escribían a mano en cada menú.
export const lineaCentrada = (texto) => {
    const recortado = texto.slice(0, ANCHO);
    const izquierda = Math.ceil((ANCHO - recortado.length) / 2);
    return `=${' '.repeat(izquierda)}${recortado.padEnd(ANCHO - izquierda)}=`;
};

// Limpia la pantalla y dibuja el encabezado. Sin título, dibuja solo el del menú principal.
export const encabezado = (titulo) => {
    console.clear();
    console.log(chalk.blue.bold('='.repeat(ANCHO + 2)));
    console.log(chalk.blue.bold(lineaCentrada('GYM ALWAYS STRONG')));
    if (titulo) {
        console.log(chalk.blue.bold(`=${'-'.repeat(ANCHO)}=`));
        console.log(chalk.blue.bold(lineaCentrada(titulo)));
    }
    console.log(chalk.blue.bold('='.repeat(ANCHO + 2)));
};
