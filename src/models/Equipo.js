module.exports = (sequelize, DataTypes) => {
    const Equipo = sequelize.define('Equipo', {
        id: {
            type: DataTypes.INTEGER,
            primaryKey: true,
            autoIncrement: true
        },
        nombre: {
            type: DataTypes.STRING(100),
            allowNull: true
        },
        turno_id: {
            type: DataTypes.INTEGER,
            allowNull: false,
            references: {
                model: 'turnos',
                key: 'id'
            }
        },
        especialista_asignacion_id: {
            type: DataTypes.INTEGER,
            allowNull: false,
            references: {
                model: 'asignaciones',
                key: 'id'
            }
        },
        jefe_asignacion_id: {
            type: DataTypes.INTEGER,
            allowNull: false,
            references: {
                model: 'asignaciones',
                key: 'id'
            }
        },
        supervisor_asignacion_id: {
            type: DataTypes.INTEGER,
            allowNull: false,
            references: {
                model: 'asignaciones',
                key: 'id'
            }
        },
        activo: {
            type: DataTypes.BOOLEAN,
            defaultValue: true
        },
        created_at: {
            type: DataTypes.DATE,
            defaultValue: DataTypes.NOW
        }
    }, {
        tableName: 'equipos',
        timestamps: false,
        indexes: [
            {fields: ['turno_id']},
            {fields: ['activo']}
        ]
    });

    return Equipo;
};
