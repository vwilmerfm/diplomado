module.exports = (sequelize, DataTypes) => {
    const HistorialCambio = sequelize.define('HistorialCambio', {
        id: {
            type: DataTypes.INTEGER,
            primaryKey: true,
            autoIncrement: true
        },
        accion: {
            type: DataTypes.STRING(50),
            allowNull: false
        },
        tabla_afectada: {
            type: DataTypes.STRING(50),
            allowNull: false
        },
        registro_id: {
            type: DataTypes.INTEGER,
            allowNull: false
        },
        usuario_anterior: {
            type: DataTypes.INTEGER,
            allowNull: true
        },
        usuario_nuevo: {
            type: DataTypes.INTEGER,
            allowNull: true
        },
        datos_anteriores: {
            type: DataTypes.JSONB,
            allowNull: true
        },
        datos_nuevos: {
            type: DataTypes.JSONB,
            allowNull: true
        },
        motivo: {
            type: DataTypes.TEXT,
            allowNull: true
        },
        fecha_cambio: {
            type: DataTypes.DATE,
            defaultValue: DataTypes.NOW
        },
        realizado_por: {
            type: DataTypes.INTEGER,
            allowNull: false,
            references: {
                model: 'usuarios',
                key: 'id'
            }
        }
    }, {
        tableName: 'historial_cambios',
        timestamps: false,
        indexes: [
            {fields: ['tabla_afectada', 'registro_id']},
            {fields: ['fecha_cambio']},
            {fields: ['realizado_por']}
        ]
    });

    return HistorialCambio;
};