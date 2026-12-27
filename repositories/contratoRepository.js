import pool from '../config/database.js';
import { formatoFechaMySQL } from '../utils/formatters.js';

class ContratoRepository {
    async crear(contrato) {
        const [result] = await pool.query(
            'INSERT INTO contratos (id_cliente, id_plan, condiciones, precio, fecha_inicio, fecha_fin, estado) VALUES (?, ?, ?, ?, ?, ?, ?)',
            [
                contrato.idCliente,
                contrato.idPlan,
                contrato.condiciones,
                contrato.precio,
                formatoFechaMySQL(contrato.fechaInicio),
                formatoFechaMySQL(contrato.fechaFin),
                contrato.estado
            ]
        );
        return result.insertId;
    }

    async buscarPorId(id, conn = pool) {
        const [rows] = await conn.query('SELECT * FROM contratos WHERE id_contrato = ?', [id]);
        return rows[0] || null;
    }

    // Bloquea la fila hasta que termine la transacción de conn.
    async buscarPorIdYBloquear(id, conn) {
        const [rows] = await conn.query('SELECT * FROM contratos WHERE id_contrato = ? FOR UPDATE', [id]);
        return rows[0] || null;
    }

    async listar() {
        const [rows] = await pool.query('SELECT * FROM contratos ORDER BY fecha_inicio DESC');
        return rows;
    }

    async actualizar(id, contrato) {
        const [result] = await pool.query('UPDATE contratos SET fecha_fin = ?, estado = ? WHERE id_contrato = ?', [
            formatoFechaMySQL(contrato.fechaFin),
            contrato.estado,
            id
        ]);
        return result.affectedRows > 0;
    }

    async cancelar(id, conn = pool) {
        const [result] = await conn.query("UPDATE contratos SET estado = 'cancelado' WHERE id_contrato = ?", [id]);
        return result.affectedRows > 0;
    }
}

export default ContratoRepository;
