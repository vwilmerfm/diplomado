module.exports = (sequelize, DataTypes) => {
    const Asignacion = sequelize.define('Asignacion', {
        id: {
            type: DataTypes.INTEGER,
            primaryKey: true,
            autoIncrement: true
        },
        usuario_id: {
            type: DataTypes.INTEGER,
            allowNull: false,
            references: {
                model: 'usuarios',
                key: 'id'
            }
        },
        rol_id: {
            type: DataTypes.INTEGER,
            allowNull: false,
            references: {
                model: 'roles',
                key: 'id'
            }
        },
        turno_id: {
            type: DataTypes.INTEGER,
            allowNull: true,
            references: {
                model: 'turnos',
                key: 'id'
            }
        },
        supervisor_id: {
            type: DataTypes.INTEGER,
            allowNull: true,
            references: {
                model: 'asignaciones',
                key: 'id'
            }
        },
        especialista_id: {
            type: DataTypes.INTEGER,
            allowNull: true,
            references: {
                model: 'asignaciones',
                key: 'id'
            }
        },
        fecha_asignacion: {
            type: DataTypes.DATE,
            defaultValue: DataTypes.NOW
        },
        fecha_fin: {
            type: DataTypes.DATE,
            allowNull: true
        },
        activo: {
            type: DataTypes.BOOLEAN,
            defaultValue: true
        },
        creado_por: {
            type: DataTypes.INTEGER,
            allowNull: true,
            references: {
                model: 'usuarios',
                key: 'id'
            }
        },
        motivo_cambio: {
            type: DataTypes.TEXT,
            allowNull: true
        }
    }, {
        tableName: 'asignaciones',
        timestamps: false,
        indexes: [
            {fields: ['usuario_id', 'rol_id']},
            {fields: ['turno_id']},
            {fields: ['supervisor_id']},
            {fields: ['activo']},
            {
                fields: ['usuario_id', 'rol_id', 'turno_id', 'activo'],
                unique: true,
                where: {activo: true}
            }
        ]
    });

    return Asignacion;
};