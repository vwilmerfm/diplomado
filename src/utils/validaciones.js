const db = require('../models');
const {Op} = require('sequelize');

class ValidacionesEquipo {
    // Validar jerarquía completa de equipo
    static async validarJerarquiaCompleta(especialistaId, jefeId, supervisorId, turnoId) {
        try {
            // Verificar que todas las asignaciones existan y estén activas
            const asignaciones = await db.Asignacion.findAll({
                where: {
                    id: [especialistaId, jefeId, supervisorId],
                    activo: true
                },
                include: [{model: db.Rol}]
            });

            if (asignaciones.length !== 3) {
                throw new Error('Una o más asignaciones no existen o están inactivas');
            }

            // Mapear asignaciones por ID
            const asignacionMap = {};
            asignaciones.forEach(asig => {
                asignacionMap[asig.id] = asig;
            });

            const especialista = asignacionMap[especialistaId];
            const jefe = asignacionMap[jefeId];
            const supervisor = asignacionMap[supervisorId];

            // Validar roles jerárquicos
            if (especialista.Rol.nivel_jerarquico !== 1) {
                throw new Error('El especialista debe tener rol de nivel 1');
            }
            if (jefe.Rol.nivel_jerarquico !== 2) {
                throw new Error('El jefe debe tener rol de nivel 2');
            }
            if (supervisor.Rol.nivel_jerarquico !== 3) {
                throw new Error('El supervisor debe tener rol de nivel 3');
            }

            // Validar que pertenecen al mismo turno
            if (jefe.turno_id !== turnoId || supervisor.turno_id !== turnoId) {
                throw new Error('Jefe y supervisor deben pertenecer al mismo turno especificado');
            }

            // Validar relaciones jerárquicas
            if (supervisor.supervisor_id !== jefeId) {
                throw new Error('El supervisor no reporta al jefe especificado');
            }

            if (jefe.especialista_id !== especialistaId) {
                throw new Error('El jefe no pertenece al especialista especificado');
            }

            return true;
        } catch (error) {
            throw new Error(`Error de validación jerárquica: ${error.message}`);
        }
    }

    // Validar capacidad de supervisor
    static async validarCapacidadSupervisor(supervisorId, limite = 10) {
        try {
            const subordinados = await db.Asignacion.count({
                where: {
                    supervisor_id: supervisorId,
                    activo: true
                }
            });

            if (subordinados >= limite) {
                throw new Error(`Supervisor ha alcanzado el límite máximo de ${limite} subordinados (actual: ${subordinados})`);
            }

            return {
                capacidad_actual: subordinados,
                capacidad_maxima: limite,
                capacidad_disponible: limite - subordinados
            };
        } catch (error) {
            throw new Error(`Error validando capacidad de supervisor: ${error.message}`);
        }
    }

    // Validar capacidad de jefe
    static async validarCapacidadJefe(jefeId, limite = 5) {
        try {
            const subordinados = await db.Asignacion.count({
                where: {
                    supervisor_id: jefeId,
                    activo: true
                }
            });

            if (subordinados >= limite) {
                throw new Error(`Jefe ha alcanzado el límite máximo de ${limite} subordinados (actual: ${subordinados})`);
            }

            return {
                capacidad_actual: subordinados,
                capacidad_maxima: limite,
                capacidad_disponible: limite - subordinados
            };
        } catch (error) {
            throw new Error(`Error validando capacidad de jefe: ${error.message}`);
        }
    }

    // Validar datos de usuario
    static validarDatosUsuario(datos) {
        const errores = [];

        // Validar nombre
        if (!datos.nombre || datos.nombre.trim().length < 2) {
            errores.push('Nombre debe tener al menos 2 caracteres');
        }
        if (datos.nombre && datos.nombre.length > 100) {
            errores.push('Nombre no puede exceder 100 caracteres');
        }
        if (datos.nombre && !/^[a-zA-ZáéíóúÁÉÍÓÚñÑ\s]{2,100}$/.test(datos.nombre)) {
            errores.push('Nombre solo puede contener letras y espacios');
        }

        // Validar email
        if (!datos.email || !this.validarEmail(datos.email)) {
            errores.push('Email debe ser válido');
        }

        // Validar teléfono (opcional)
        if (datos.telefono && !this.validarTelefono(datos.telefono)) {
            errores.push('Teléfono debe ser válido (formato: +591 XXXXXXXX)');
        }

        if (errores.length > 0) {
            throw new Error(`Datos de usuario inválidos: ${errores.join(', ')}`);
        }

        return true;
    }

    // Validar email
    static validarEmail(email) {
        const regex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        return regex.test(email.trim());
    }

    // Validar teléfono boliviano
    static validarTelefono(telefono) {
        // Formato boliviano: +591 XXXXXXXX o 591XXXXXXXX o XXXXXXXX
        const regex = /^(\+?591)?[67]\d{7}$/;
        const cleaned = telefono.replace(/[\s\-\(\)]/g, '');
        return regex.test(cleaned);
    }

    // Validar unicidad de usuario
    static async validarUsuarioUnico(email, usuarioId = null) {
        try {
            const whereClause = {
                email: email.trim().toLowerCase(),
                activo: true
            };

            if (usuarioId) {
                whereClause.id = {[Op.ne]: usuarioId};
            }

            const usuarioExistente = await db.Usuario.findOne({where: whereClause});

            if (usuarioExistente) {
                throw new Error(`Email '${email}' ya está registrado por otro usuario`);
            }

            return true;
        } catch (error) {
            throw new Error(`Error validando unicidad de usuario: ${error.message}`);
        }
    }

    // Validar rango de fechas
    static validarFechas(fechaInicio, fechaFin) {
        try {
            const inicio = new Date(fechaInicio);
            const fin = new Date(fechaFin);

            if (isNaN(inicio.getTime()) || isNaN(fin.getTime())) {
                throw new Error('Las fechas deben ser válidas');
            }

            if (inicio >= fin) {
                throw new Error('Fecha de inicio debe ser anterior a fecha de fin');
            }

            const diferenciaDias = (fin - inicio) / (1000 * 60 * 60 * 24);
            if (diferenciaDias > 365) {
                throw new Error('El rango de fechas no puede ser mayor a 1 año');
            }

            // Validar que no sean fechas futuras muy lejanas
            const maxFuturo = new Date();
            maxFuturo.setFullYear(maxFuturo.getFullYear() + 1);

            if (fin > maxFuturo) {
                throw new Error('La fecha de fin no puede ser más de 1 año en el futuro');
            }

            return {
                fecha_inicio: inicio,
                fecha_fin: fin,
                diferencia_dias: Math.ceil(diferenciaDias)
            };
        } catch (error) {
            throw new Error(`Error validando fechas: ${error.message}`);
        }
    }

    // Validar que no existan conflictos de asignación
    static async validarConflictosAsignacion(usuarioId, rolId, turnoId, asignacionId = null) {
        try {
            const whereClause = {
                usuario_id: usuarioId,
                activo: true
            };

            if (asignacionId) {
                whereClause.id = {[Op.ne]: asignacionId};
            }

            // Verificar si ya tiene este rol en este turno
            const asignacionExistente = await db.Asignacion.findOne({
                where: {
                    ...whereClause,
                    rol_id: rolId,
                    turno_id: turnoId
                }
            });

            if (asignacionExistente) {
                const rol = await db.Rol.findByPk(rolId);
                const turno = await db.Turno.findByPk(turnoId);
                throw new Error(`Usuario ya tiene el rol '${rol.nombre}' en el turno '${turno.nombre}'`);
            }

            // Validación especial para jefe de turno (solo puede estar en un turno)
            if (rolId === 2) { // jefe_turno
                const jefeEnOtroTurno = await db.Asignacion.findOne({
                    where: {
                        ...whereClause,
                        rol_id: rolId,
                        turno_id: {[Op.ne]: turnoId}
                    },
                    include: [{model: db.Turno}]
                });

                if (jefeEnOtroTurno) {
                    throw new Error(`Usuario ya es jefe en el turno '${jefeEnOtroTurno.Turno.nombre}'`);
                }
            }

            return true;
        } catch (error) {
            throw new Error(`Error validando conflictos de asignación: ${error.message}`);
        }
    }

    // Validar integridad de movimiento jerárquico
    static async validarMovimientoJerarquico(asignacionId, nuevoSupervisorId) {
        try {
            // Obtener información de la asignación a mover
            const asignacion = await db.Asignacion.findByPk(asignacionId, {
                include: [{model: db.Rol}, {model: db.Turno}]
            });

            if (!asignacion || !asignacion.activo) {
                throw new Error('Asignación no encontrada o inactiva');
            }

            // Obtener información del nuevo supervisor
            const nuevoSupervisor = await db.Asignacion.findByPk(nuevoSupervisorId, {
                include: [{model: db.Rol}, {model: db.Turno}]
            });

            if (!nuevoSupervisor || !nuevoSupervisor.activo) {
                throw new Error('Nuevo supervisor no encontrado o inactivo');
            }

            // Verificar niveles jerárquicos
            if (nuevoSupervisor.Rol.nivel_jerarquico >= asignacion.Rol.nivel_jerarquico) {
                throw new Error('El nuevo supervisor debe tener un nivel jerárquico menor');
            }

            // Verificar que no se cree un ciclo
            const rutaJerarquica = await this.obtenerRutaJerarquica(nuevoSupervisorId);
            if (rutaJerarquica.includes(asignacionId)) {
                throw new Error('El movimiento crearía un ciclo en la jerarquía');
            }

            // Verificar compatibilidad de turnos
            if (asignacion.turno_id && nuevoSupervisor.turno_id &&
                asignacion.turno_id !== nuevoSupervisor.turno_id) {
                throw new Error(`Conflicto de turnos: asignación en '${asignacion.Turno.nombre}', supervisor en '${nuevoSupervisor.Turno.nombre}'`);
            }

            // Verificar capacidad del nuevo supervisor
            await this.validarCapacidadSupervisor(nuevoSupervisorId);

            return {
                asignacion_valida: true,
                nuevo_turno: nuevoSupervisor.turno_id,
                nivel_jerarquico_origen: asignacion.Rol.nivel_jerarquico,
                nivel_jerarquico_destino: nuevoSupervisor.Rol.nivel_jerarquico
            };
        } catch (error) {
            throw new Error(`Error validando movimiento jerárquico: ${error.message}`);
        }
    }

    // Obtener ruta jerárquica hasta la raíz
    static async obtenerRutaJerarquica(asignacionId) {
        const ruta = [];
        let actualId = asignacionId;

        while (actualId && ruta.length < 10) { // Límite para evitar loops infinitos
            const asignacion = await db.Asignacion.findByPk(actualId);
            if (!asignacion) break;

            ruta.push(actualId);
            actualId = asignacion.supervisor_id;
        }

        return ruta;
    }

    // Validar datos de emergencia
    static validarDatosEmergencia(motivo, prioridad = 'media') {
        const errores = [];

        if (!motivo || motivo.trim().length < 10) {
            errores.push('Motivo de emergencia debe tener al menos 10 caracteres');
        }

        if (motivo && motivo.length > 1000) {
            errores.push('Motivo de emergencia no puede exceder 1000 caracteres');
        }

        const prioridadesValidas = ['baja', 'media', 'alta', 'critica'];
        if (prioridad && !prioridadesValidas.includes(prioridad)) {
            errores.push(`Prioridad debe ser una de: ${prioridadesValidas.join(', ')}`);
        }

        if (errores.length > 0) {
            throw new Error(`Datos de emergencia inválidos: ${errores.join(', ')}`);
        }

        return {
            motivo: motivo.trim(),
            prioridad: prioridad || 'media',
            timestamp: new Date()
        };
    }
}

module.exports = ValidacionesEquipo;