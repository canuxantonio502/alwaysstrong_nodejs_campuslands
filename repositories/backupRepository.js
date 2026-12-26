import pool from '../config/database.js';
import dayjs from 'dayjs';

class BackupRepository {
    constructor(connectionPool = pool) {
        this.pool = connectionPool;
        // Orden topológico respetando restricciones de claves foráneas
        this.ordenTopologico = [
            'clientes',
            'planes_entrenamiento',
            'contratos',
            'seguimientos',
            'planes_nutricionales',
            'alimentos_dia',
            'movimientos_financieros'
        ];
        // Tablas que tienen claves foráneas hacia cada tabla (sale de sql/ddl.sql)
        this.dependientesDirectos = {
            clientes: ['contratos', 'movimientos_financieros'],
            planes_entrenamiento: ['contratos'],
            contratos: ['seguimientos', 'planes_nutricionales', 'movimientos_financieros'],
            planes_nutricionales: ['alimentos_dia'],
            seguimientos: [],
            alimentos_dia: [],
            movimientos_financieros: []
        };
    }

    /**
     * Obtiene el orden de dependencias de las entidades
     * @returns {string[]}
     */
    obtenerOrdenTopologico() {
        return [...this.ordenTopologico];
    }

    /**
     * Tablas que dependen, directa o indirectamente, de una tabla. Vaciar la tabla
     * sin vaciar también estas dejaría registros apuntando a filas que ya no existen.
     * @param {string} coleccion
     * @returns {string[]}
     */
    obtenerDependientes(coleccion) {
        const encontrados = new Set();
        const pendientes = [...(this.dependientesDirectos[coleccion] ?? [])];
        while (pendientes.length > 0) {
            const actual = pendientes.shift();
            if (encontrados.has(actual)) continue;
            encontrados.add(actual);
            pendientes.push(...(this.dependientesDirectos[actual] ?? []));
        }
        return this.ordenTopologico.filter((col) => encontrados.has(col));
    }

    /**
     * Obtiene todos los registros de una colección/tabla formateando fechas
     * @param {string} coleccion
     * @returns {Promise<Array<Object>>}
     */
    async obtenerDatosColeccion(coleccion) {
        const [rows] = await this.pool.query(`SELECT * FROM \`${coleccion}\``);
        return rows.map((row) => {
            const rowLimpia = { ...row };
            for (const key of Object.keys(rowLimpia)) {
                if (rowLimpia[key] instanceof Date) {
                    rowLimpia[key] = dayjs(rowLimpia[key]).format('YYYY-MM-DD');
                }
            }
            return rowLimpia;
        });
    }

    /**
     * Obtiene la estructura de columnas de una tabla para validación de compatibilidad
     * @param {string} coleccion
     * @returns {Promise<Array<Object>>}
     */
    async obtenerColumnasTabla(coleccion) {
        try {
            const [rows] = await this.pool.query(`DESCRIBE \`${coleccion}\``);
            return rows.map((col) => ({
                campo: col.Field,
                tipo: col.Type,
                permiteNulo: col.Null === 'YES',
                llave: col.Key,
                defecto: col.Default,
                extra: col.Extra
            }));
        } catch (error) {
            if (error.code === 'ER_NO_SUCH_TABLE') {
                return null;
            }
            throw error;
        }
    }

    /**
     * Verifica si una tabla existe en la base de datos
     * @param {string} coleccion
     * @returns {Promise<boolean>}
     */
    async verificarExistenciaTabla(coleccion) {
        const [rows] = await this.pool.query('SHOW TABLES LIKE ?', [coleccion]);
        return rows.length > 0;
    }

    /**
     * Restaura colecciones de manera atómica dentro de una transacción MySQL
     * @param {Object} datosPorColeccion Objeto donde las claves son nombres de tabla y los valores arreglos de filas
     * @param {string[]} coleccionesAProcesar Lista de colecciones que se restaurarán
     * @returns {Promise<Object>} Resumen de registros restaurados por colección
     */
    async restaurarColecciones(datosPorColeccion, coleccionesAProcesar) {
        // Los nombres de tabla y de columna van dentro del SQL, así que solo se aceptan
        // los que el proyecto conoce, aunque quien llame ya haya validado el archivo.
        for (const col of coleccionesAProcesar) {
            if (!this.ordenTopologico.includes(col)) {
                throw new Error(`La colección '${col}' no se puede restaurar.`);
            }
        }

        const conn = await this.pool.getConnection();
        const resumen = {};

        try {
            await conn.beginTransaction();
            // Las claves foráneas siguen activas: se borra en orden inverso y se inserta en orden,
            // así que una restauración completa no las necesita apagadas, y si algo quedara
            // apuntando a una fila que no existe, MySQL lo rechaza y se revierte todo.

            // 1. Limpieza en orden inverso de dependencias
            const ordenBorrado = [...this.ordenTopologico]
                .reverse()
                .filter((col) => coleccionesAProcesar.includes(col));

            for (const col of ordenBorrado) {
                await conn.query(`DELETE FROM \`${col}\``);
            }

            // 2. Inserción en orden de dependencias
            const ordenInsercion = this.ordenTopologico.filter((col) => coleccionesAProcesar.includes(col));

            for (const col of ordenInsercion) {
                const filas = datosPorColeccion[col] || [];
                let contador = 0;

                const [descripcion] = await conn.query(`DESCRIBE \`${col}\``);
                const tiposPorColumna = new Map(descripcion.map((c) => [c.Field, String(c.Type).toLowerCase()]));

                for (const fila of filas) {
                    const columnas = Object.keys(fila);
                    if (columnas.length === 0) continue;

                    const desconocidas = columnas.filter((campo) => !tiposPorColumna.has(campo));
                    if (desconocidas.length > 0) {
                        throw new Error(
                            `La colección '${col}' trae campos que no existen en la tabla: ${desconocidas.join(', ')}.`
                        );
                    }

                    // Solo las columnas DATE se normalizan; un texto como "2026-09-25 subió de peso"
                    // en comentarios debe quedar tal cual.
                    const valores = columnas.map((campo) => {
                        const val = fila[campo];
                        if (val === undefined || val === null) return null;
                        if (tiposPorColumna.get(campo) === 'date' && (val instanceof Date || typeof val === 'string')) {
                            const fecha = dayjs(val);
                            return fecha.isValid() ? fecha.format('YYYY-MM-DD') : val;
                        }
                        return val;
                    });

                    const columnasEscapadas = columnas.map((c) => `\`${c}\``).join(', ');
                    const placeholders = columnas.map(() => '?').join(', ');
                    const sql = `INSERT INTO \`${col}\` (${columnasEscapadas}) VALUES (${placeholders})`;

                    await conn.query(sql, valores);
                    contador++;
                }

                resumen[col] = contador;
            }

            await conn.commit();
            return resumen;
        } catch (error) {
            await conn.rollback();
            throw error;
        } finally {
            conn.release();
        }
    }
}

export default BackupRepository;
