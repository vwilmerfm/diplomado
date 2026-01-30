module.exports = (sequelize, DataTypes) => {
    const Turno = sequelize.define('Turno', {
        id: {
            type: DataTypes.INTEGER,
            primaryKey: true,
            autoIncrement: true
        },
        nombre: {
            type: DataTypes.STRING(50),
            allowNull: false,
            unique: true
        },
        hora_inicio: {
            type: DataTypes.TIME,
            allowNull: true
        },
        hora_fin: {
            type: DataTypes.TIME,
            allowNull: true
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
        tableName: 'turnos',
        timestamps: false
    });

    return Turno;
};