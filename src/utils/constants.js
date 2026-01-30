module.exports = {
    ROLES: {
        ESPECIALISTA: {
            ID: 1,
            NOMBRE: 'especialista',
            NIVEL: 1,
            CAPACIDAD_MAXIMA: 10
        },
        JEFE_TURNO: {
            ID: 2,
            NOMBRE: 'jefe_turno',
            NIVEL: 2,
            CAPACIDAD_MAXIMA: 5
        },
        SUPERVISOR: {
            ID: 3,
            NOMBRE: 'supervisor',
            NIVEL: 3,
            CAPACIDAD_MAXIMA: 10
        },
        CODIFICADOR: {
            ID: 4,
            NOMBRE: 'codificador',
            NIVEL: 4,
            CAPACIDAD_MAXIMA: 0
        }
    },

    TURNOS: {
        MAÑANA: {
            ID: 1,
            NOMBRE: 'mañana',
            HORA_INICIO: '08:00',
            HORA_FIN: '16:00'
        },
        TARDE: {
            ID: 2,
            NOMBRE: 'tarde',
            HORA_INICIO: '16:00',
            HORA_FIN: '00:00'
        }
    },

    ACCIONES_HISTORIAL: {
        CREACION: 'creacion',
        ACTUALIZACION: 'actualizacion',
        ELIMINACION: 'eliminacion',
        ASIGNACION: 'asignacion',
        REASIGNACION: 'reasignacion',
        EMERGENCIA_SUPERVISOR: 'emergencia_supervisor',
        EMERGENCIA_JEFE: 'emergencia_jefe',
        CAMBIO_ROL: 'cambio_rol',
        DESACTIVACION: 'desactivacion'
    },

    ESTADOS: {
        ACTIVO: true,
        INACTIVO: false
    },

    PRIORIDADES_EMERGENCIA: {
        BAJA: 'baja',
        MEDIA: 'media',
        ALTA: 'alta',
        CRITICA: 'critica'
    },

    MENSAJES_ERROR: {
        USUARIO_NO_ENCONTRADO: 'Usuario no encontrado',
        ASIGNACION_NO_ENCONTRADA: 'Asignación no encontrada',
        EQUIPO_NO_ENCONTRADO: 'Equipo no encontrado',
        PERMISOS_INSUFICIENTES: 'Permisos insuficientes',
        DATOS_INVALIDOS: 'Datos de entrada inválidos',
        JERARQUIA_INVALIDA: 'Jerarquía inválida',
        CAPACIDAD_EXCEDIDA: 'Capacidad máxima excedida',
        YA_EXISTE: 'El registro ya existe',
        REFERENCIA_INVALIDA: 'Referencia a registro inválida'
    },

    REGEX: {
        EMAIL: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
        TELEFONO: /^[\+]?[0-9\s\-\(\)]{7,15}$/,
        NOMBRE: /^[a-zA-ZáéíóúÁÉÍÓÚñÑ\s]{2,100}$/,
        HORA: /^([0-1]?[0-9]|2[0-3]):[0-5][0-9]$/
    }
};