import fs from 'fs/promises';
import path from 'path';
import BackupRepository from '../repositories/backupRepository.js';
import { COLECCIONES_DISPONIBLES } from './backupService.js';

class RestoreService {
    constructor(backupRepository = new BackupRepository()) {
        this.backupRepository = backupRepository;
        this.coleccionesValidas = COLECCIONES_DISPONIBLES.map((c) => c.id);
    }

    /**
     * Lista todos los archivos de respaldo disponibles en la carpeta /backups
     * @param {string} [carpetaDestino='backups']
     * @returns {Promise<Array<Object>>}
     */
    async listarArchivosBackup(carpetaDestino = 'backups') {
        const rutaCarpeta = path.resolve(carpetaDestino);
        await fs.mkdir(rutaCarpeta, { recursive: true });

        const archivos = await fs.readdir(rutaCarpeta);
        const archivosJson = archivos.filter((a) => a.toLowerCase().endsWith('.json'));

        const listaConDetalles = [];
        for (const nombre of archivosJson) {
            const rutaCompleta = path.join(rutaCarpeta, nombre);
            const stats = await fs.stat(rutaCompleta);
            listaConDetalles.push({
                nombre,
                ruta: rutaCompleta,
                tamanoBytes: stats.size,
                tamanoKb: (stats.size / 1024).toFixed(2),
                fechaModificacion: stats.mtime
            });
        }

        // Ordenar del más reciente al más antiguo
        return listaConDetalles.sort((a, b) => b.fechaModificacion - a.fechaModificacion);
    }

    /**
     * Valida exhaustivamente la compatibilidad de un archivo de respaldo con el sistema actual y la BD
     * @param {string} rutaArchivo Ruta absoluta o relativa al archivo JSON
     * @returns {Promise<Object>} Resultado de la validación
     */
    async validarCompatibilidad(rutaArchivo) {
        const errores = [];
        const advertencias = [];
        let parsed = null;

        // 1. Validar existencia y lectura del archivo
        try {
            const contenido = await fs.readFile(rutaArchivo, 'utf-8');
            parsed = JSON.parse(contenido);
        } catch (error) {
            if (error.code === 'ENOENT') {
                return {
                    esCompatible: false,
                    errores: [`El archivo especificado no existe: ${rutaArchivo}`],
                    advertencias: [],
                    resumen: null,
                    datosBackup: null
                };
            }
            return {
                esCompatible: false,
                errores: [`El archivo no contiene un formato JSON válido: ${error.message}`],
                advertencias: [],
                resumen: null,
                datosBackup: null
            };
        }

        // 2. Validar estructura general del documento de respaldo
        if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
            errores.push('El contenido del archivo no es un objeto JSON válido para respaldo.');
            return { esCompatible: false, errores, advertencias, resumen: null, datosBackup: null };
        }

        if (!Array.isArray(parsed.colecciones) || parsed.colecciones.length === 0) {
            errores.push("El respaldo no contiene la propiedad 'colecciones' o la lista está vacía.");
        }

        if (!parsed.datos || typeof parsed.datos !== 'object' || Array.isArray(parsed.datos)) {
            errores.push("El respaldo no contiene un bloque de 'datos' válido.");
        }

        if (errores.length > 0) {
            return { esCompatible: false, errores, advertencias, resumen: null, datosBackup: null };
        }

        // 3. Validar compatibilidad de aplicación y metadatos
        if (parsed.metadata) {
            if (parsed.metadata.app && parsed.metadata.app !== 'alwaysstrong_nodejs_campuslands') {
                advertencias.push(
                    `El respaldo proviene de una aplicación diferente ('${parsed.metadata.app}'). Proceda con cautela.`
                );
            }
        } else {
            advertencias.push('El archivo no incluye sección de metadatos.');
        }

        // 4. Validar que las colecciones pertenezcan al ecosistema del proyecto
        for (const col of parsed.colecciones) {
            if (!this.coleccionesValidas.includes(col)) {
                errores.push(`La colección '${col}' no es compatible ni reconocida por este proyecto.`);
            }
        }

        // 5. Validar existencia en la base de datos y coincidencia de columnas (esquema)
        const resumenDetallado = {};
        for (const col of parsed.colecciones) {
            if (!this.coleccionesValidas.includes(col)) continue;

            const columnasBD = await this.backupRepository.obtenerColumnasTabla(col);
            if (!columnasBD) {
                errores.push(`La tabla '${col}' no existe en la base de datos MySQL.`);
                continue;
            }

            const nombresColumnasBD = new Set(columnasBD.map((c) => c.campo));
            const filas = parsed.datos[col];

            if (!Array.isArray(filas)) {
                errores.push(`Los datos para la colección '${col}' deben ser un arreglo de registros.`);
                continue;
            }

            resumenDetallado[col] = filas.length;

            // Verificar si hay registros y si sus campos coinciden con las columnas existentes
            if (filas.length > 0) {
                const columnasDesconocidas = new Set();
                for (const fila of filas) {
                    if (typeof fila !== 'object' || fila === null) {
                        errores.push(`La colección '${col}' contiene elementos que no son objetos válidos.`);
                        break;
                    }
                    for (const campo of Object.keys(fila)) {
                        if (!nombresColumnasBD.has(campo)) {
                            columnasDesconocidas.add(campo);
                        }
                    }
                }

                if (columnasDesconocidas.size > 0) {
                    errores.push(
                        `La colección '${col}' contiene campos inexistentes en la base de datos: ${[...columnasDesconocidas].join(', ')}.`
                    );
                }
            }
        }

        const totalRegistros = Object.values(resumenDetallado).reduce((acc, n) => acc + n, 0);

        const resumen = {
            archivo: path.basename(rutaArchivo),
            ruta: rutaArchivo,
            version: parsed.metadata?.version || '1.0.0',
            app: parsed.metadata?.app || 'Desconocida',
            timestamp: parsed.metadata?.timestamp || null,
            fechaGeneracion: parsed.metadata?.fechaGeneracion || null,
            tipo:
                parsed.metadata?.tipo ||
                (parsed.colecciones.length === this.coleccionesValidas.length ? 'completo' : 'parcial'),
            colecciones: parsed.colecciones,
            resumenColecciones: resumenDetallado,
            totalRegistros: totalRegistros
        };

        return {
            esCompatible: errores.length === 0,
            errores,
            advertencias,
            resumen,
            datosBackup: parsed
        };
    }

    /**
     * Revisa que una selección de colecciones se pueda restaurar sin romper relaciones.
     * Restaurar una tabla la vacía primero, así que también deben restaurarse las tablas
     * que dependen de ella; si no, quedarían contratos sin cliente o alimentos sin plan.
     * @param {Object} datosBackup Contenido del respaldo
     * @param {string[]} colecciones Colecciones elegidas
     * @returns {string[]} Errores encontrados (vacío si la selección es válida)
     */
    validarSeleccion(datosBackup, colecciones) {
        const errores = [];
        const enArchivo = datosBackup?.colecciones ?? [];

        for (const col of colecciones) {
            if (!enArchivo.includes(col)) {
                errores.push(`La colección '${col}' no está presente en el archivo de respaldo.`);
            }
        }

        for (const col of colecciones) {
            const faltantes = this.backupRepository
                .obtenerDependientes(col)
                .filter((dep) => !colecciones.includes(dep));
            if (faltantes.length === 0) continue;

            const noEstanEnArchivo = faltantes.filter((dep) => !enArchivo.includes(dep));
            const detalle =
                noEstanEnArchivo.length > 0
                    ? ` El archivo no incluye: ${noEstanEnArchivo.join(', ')}; usa un respaldo completo.`
                    : '';
            errores.push(
                `Para restaurar '${col}' también hay que restaurar ${faltantes.join(', ')}, porque dependen de ella.${detalle}`
            );
        }

        return errores;
    }

    /**
     * Ejecuta la restauración de las colecciones seleccionadas en la base de datos
     * @param {Object} datosBackup Contenido del respaldo previamente validado
     * @param {string[]} [coleccionesAProcesar=null] Colecciones específicas a restaurar (null para todas las del archivo)
     * @returns {Promise<Object>} Resumen de la restauración
     */
    async ejecutarRestauracion(datosBackup, coleccionesAProcesar = null) {
        if (!datosBackup || !datosBackup.datos || !Array.isArray(datosBackup.colecciones)) {
            throw new Error('Estructura de respaldo inválida para ejecutar la restauración.');
        }

        let colecciones = coleccionesAProcesar;
        if (!colecciones || colecciones.length === 0) {
            colecciones = datosBackup.colecciones;
        }

        const errores = this.validarSeleccion(datosBackup, colecciones);
        if (errores.length > 0) {
            throw new Error(errores.join(' '));
        }

        let resultado;
        try {
            resultado = await this.backupRepository.restaurarColecciones(datosBackup.datos, colecciones);
        } catch (error) {
            // Con las claves foráneas activas, MySQL rechaza filas que apuntan a registros inexistentes.
            if (error.code === 'ER_NO_REFERENCED_ROW_2' || error.code === 'ER_ROW_IS_REFERENCED_2') {
                throw new Error(
                    `El respaldo tiene registros que apuntan a datos que no existen, así que no se restauró nada. Detalle de MySQL: ${error.sqlMessage ?? error.message}`
                );
            }
            throw error;
        }

        const totalRegistros = Object.values(resultado).reduce((acc, curr) => acc + curr, 0);

        return {
            exito: true,
            coleccionesRestauradas: resultado,
            totalRegistros: totalRegistros
        };
    }
}

export default RestoreService;
