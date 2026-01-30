const db = require('../models');

class HistorialService {
    async registrar(datosHistorial, transaction = null) {
        const {
            accion,
            tabla_afectada,
            registro_id,
            usuario_anterior = null,
            usuario_nuevo = null,
            datos_anteriores = null,
            datos_nuevos = null,
            motivo,
            realizado_por
        } = datosHistorial;

        const historial = await db.HistorialCambio.create({
            accion,
            tabla_afectada,
            registro_id,
            usuario_anterior,
            usuario_nuevo,
            datos_anteriores,
            datos_nuevos,
            motivo,
            realizado_por
        }, {transaction});

        return historial;
    }

    async obtenerHistorialPorRegistro(tablaAfectada, registroId, limite = 50) {
        return await db.HistorialCambio.findAll({
            where: {
                tabla_afectada: tablaAfectada,
                registro_id: registroId
            },
            include: [
                {
                    model: db.Usuario,
                    as: 'RealizadoPor',
                    attributes: ['id', 'nombre', 'email']
                }
            ],
            order: [['fecha_cambio', 'DESC']],
            limit: limite
        });
    }

    async obtenerHistorialPorUsuario(usuarioId, limite = 100) {
        return await db.HistorialCambio.findAll({
            where: {
                realizado_por: usuarioId
            },
            include: [
                {
                    model: db.Usuario,
                    as: 'RealizadoPor',
                    attributes: ['id', 'nombre', 'email']
                }
            ],
            order: [['fecha_cambio', 'DESC']],
            limit: limite
        });
    }

    async obtenerHistorialPorFecha(fechaInicio, fechaFin, limite = 200) {
        return await db.HistorialCambio.findAll({
            where: {
                fecha_cambio: {
                    [db.Sequelize.Op.between]: [fechaInicio, fechaFin]
                }
            },
            include: [
                {
                    model: db.Usuario,
                    as: 'RealizadoPor',
                    attributes: ['id', 'nombre', 'email']
                }
            ],
            order: [['fecha_cambio', 'DESC']],
            limit: limite
        });
    }

    async obtenerEstadisticasActividad(fechaInicio, fechaFin) {
        const query = `
      SELECT 
        accion,
        tabla_afectada,
        COUNT(*) as cantidad,
        COUNT(DISTINCT realizado_por) as usuarios_distintos,
        MIN(fecha_cambio) as primera_ocurrencia,
        MAX(fecha_cambio) as ultima_ocurrencia
      FROM historial_cambios
      WHERE fecha_cambio BETWEEN :fechaInicio AND :fechaFin
      GROUP BY accion, tabla_afectada
      ORDER BY cantidad DESC;
    `;

        return await db.sequelize.query(query, {
            replacements: {fechaInicio, fechaFin},
            type: db.Sequelize.QueryTypes.SELECT
        });
    }
}

module.exports = new HistorialService();
