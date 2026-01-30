const {Sequelize, DataTypes} = require('sequelize');
require('dotenv').config();

const sequelize = new Sequelize(
    process.env.DB_NAME,
    process.env.DB_USER,
    process.env.DB_PASSWORD,
    {
        host: process.env.DB_HOST,
        dialect: 'postgres',
        logging: process.env.NODE_ENV === 'development' ? console.log : false,
        pool: {
            max: 5,
            min: 0,
            acquire: 30000,
            idle: 10000
        }
    }
);

// Importar modelos
const Usuario = require('./Usuario')(sequelize, DataTypes);
const Rol = require('./Rol')(sequelize, DataTypes);
const Turno = require('./Turno')(sequelize, DataTypes);
const Asignacion = require('./Asignacion')(sequelize, DataTypes);
const Equipo = require('./Equipo')(sequelize, DataTypes);
const HistorialCambio = require('./HistorialCambio')(sequelize, DataTypes);

// Definir asociaciones
const db = {
    sequelize,
    Sequelize,
    Usuario,
    Rol,
    Turno,
    Asignacion,
    Equipo,
    HistorialCambio
};

// ====================================
// ASOCIACIONES
// ====================================

// Usuario - Asignacion (1:N)
Usuario.hasMany(Asignacion, {foreignKey: 'usuario_id'});
Asignacion.belongsTo(Usuario, {foreignKey: 'usuario_id'});

// Rol - Asignacion (1:N)
Rol.hasMany(Asignacion, {foreignKey: 'rol_id'});
Asignacion.belongsTo(Rol, {foreignKey: 'rol_id'});

// Turno - Asignacion (1:N)
Turno.hasMany(Asignacion, {foreignKey: 'turno_id'});
Asignacion.belongsTo(Turno, {foreignKey: 'turno_id'});

// Asignacion auto-referencial para jerarquía
Asignacion.hasMany(Asignacion, {
    as: 'Subordinados',
    foreignKey: 'supervisor_id'
});
Asignacion.belongsTo(Asignacion, {
    as: 'Supervisor',
    foreignKey: 'supervisor_id'
});

// Especialista referencia
Asignacion.belongsTo(Asignacion, {
    as: 'Especialista',
    foreignKey: 'especialista_id'
});

// Usuario creador
Usuario.hasMany(Asignacion, {
    as: 'AsignacionesCreadas',
    foreignKey: 'creado_por'
});
Asignacion.belongsTo(Usuario, {
    as: 'Creador',
    foreignKey: 'creado_por'
});

// Equipo asociaciones
Turno.hasMany(Equipo, {foreignKey: 'turno_id'});
Equipo.belongsTo(Turno, {foreignKey: 'turno_id'});

Asignacion.hasMany(Equipo, {
    as: 'EquiposEspecialista',
    foreignKey: 'especialista_asignacion_id'
});
Asignacion.hasMany(Equipo, {
    as: 'EquiposJefe',
    foreignKey: 'jefe_asignacion_id'
});
Asignacion.hasMany(Equipo, {
    as: 'EquiposSupervisor',
    foreignKey: 'supervisor_asignacion_id'
});

Equipo.belongsTo(Asignacion, {
    as: 'EspecialistaAsignacion',
    foreignKey: 'especialista_asignacion_id'
});
Equipo.belongsTo(Asignacion, {
    as: 'JefeAsignacion',
    foreignKey: 'jefe_asignacion_id'
});
Equipo.belongsTo(Asignacion, {
    as: 'SupervisorAsignacion',
    foreignKey: 'supervisor_asignacion_id'
});

// HistorialCambio asociaciones
Usuario.hasMany(HistorialCambio, {foreignKey: 'realizado_por'});
HistorialCambio.belongsTo(Usuario, {
    as: 'RealizadoPor',
    foreignKey: 'realizado_por'
});

module.exports = db;