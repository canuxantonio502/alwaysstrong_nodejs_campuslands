import dayjs from 'dayjs';
import customParseFormat from 'dayjs/plugin/customParseFormat.js';

dayjs.extend(customParseFormat);

const FORMATO_FECHA = 'YYYY-MM-DD';

// Convierte lo que escribe el usuario ('AAAA-MM-DD') en una fecha a medianoche local.
// new Date('2026-09-25') toma el texto como UTC, y en Guatemala (UTC-6) eso cae el 24.
// Devuelve una fecha inválida si el valor falta o no tiene el formato, para que el modelo lo rechace.
export const aFechaLocal = (valor) => {
    if (valor instanceof Date) return new Date(valor.getTime());
    if (valor === null || valor === undefined) return new Date(NaN);
    const fecha = dayjs(String(valor).trim(), FORMATO_FECHA, true);
    return fecha.isValid() ? fecha.toDate() : new Date(NaN);
};

// Para fechas que se pueden dejar vacías: vacío es null, y un formato inválido se rechaza.
export const aFechaOpcional = (valor) => {
    if (valor === null || valor === undefined || valor === '') return null;
    const fecha = aFechaLocal(valor);
    if (isNaN(fecha.getTime())) {
        throw new Error(`Fecha inválida: "${valor}". Usa el formato AAAA-MM-DD.`);
    }
    return fecha;
};

// Fecha lista para una columna DATE, o null si está vacía.
export const formatoFechaMySQL = (valor) => {
    const fecha = aFechaOpcional(valor);
    return fecha && dayjs(fecha).format(FORMATO_FECHA);
};

export const formatoMoneda = (monto) => `Q${Number(monto ?? 0).toFixed(2)}`;

// Para mostrar fechas que vienen de MySQL en las tablas. mysql2 las entrega a medianoche local,
// así que se formatean en hora local; toISOString() las pasaría a UTC.
export const formatoFechaVisible = (fecha) => (fecha ? dayjs(fecha).format(FORMATO_FECHA) : '-');
