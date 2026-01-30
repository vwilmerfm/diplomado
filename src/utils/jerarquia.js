const db = require('../models');
const {Op} = require('sequelize');

class JerarquiaUtils {
    constructor() {
        this.ROLES = {
            ESPECIALISTA: 1,
            JEFE_TURNO: 2,
            SUPERVISOR: 3,
            CODIFICADOR: 4
        };

        this.CAPACIDADES_MAXIMAS = {
            [this.ROLES.ESPECIALISTA]: 10, // máximo jefes
            [this.ROLES.JEFE_TURNO]: 5,    // máximo supervisores
            [this.ROLES.SUPERVISOR]: 10,   // máximo codificadores
            [this.ROLES.CODIFICADOR]: 0    // no tiene subordinados
        };
    }

    // Construir árbol jerárquico completo para un turno
    async construirArbolJerarquico(turnoId) {
        try {
            const asignaciones = await db.Asignacion.findAll({
                where: {
                    [Op.or]: [
                        {turno_id: turnoId},
                        {turno_id: null} // Incluir especialistas sin turno específico
                    ],
                    activo: true
                },
                include: [
                    {
                        model: db.Usuario,
                        attributes: ['id', 'nombre', 'email']
                    },
                    {
                        model: db.Rol,
                        attributes: ['id', 'nombre', 'nivel_jerarquico']
                    },
                    {
                        model: db.Turno,
                        attributes: ['id', 'nombre'],
                        required: false
                    }
                ],
                order: [
                    [{model: db.Rol}, 'nivel_jerarquico', 'ASC'],
                    [{model: db.Usuario}, 'nombre', 'ASC']
                ]
            });

            const arbol = this.organizarEnArbol(asignaciones);

            return {
                turno_id: turnoId,
                total_personas: asignaciones.length,
                fecha_generacion: new Date(),
                estructura: arbol,
                estadisticas: this.calcularEstadisticasArbol(asignaciones)
            };
        } catch (error) {
            throw new Error(`Error construyendo árbol jerárquico: ${error.message}`);
        }
    }

    // Organizar asignaciones en estructura de árbol
    organizarEnArbol(asignaciones) {
        const nodos = {};
        const raices = [];

        // Crear nodos con información completa
        asignaciones.forEach(asignacion => {
            nodos[asignacion.id] = {
                id: asignacion.id,
                usuario: asignacion.Usuario,
                rol: asignacion.Rol,
                turno: asignacion.Turno,
                supervisor_id: asignacion.supervisor_id,
                fecha_asignacion: asignacion.fecha_asignacion,
                hijos: [],
                nivel_en_arbol: 0,
                capacidad: {
                    actual: 0,
                    maxima: this.CAPACIDADES_MAXIMAS[asignacion.rol_id] || 0
                }
            };
        });

        // Establecer relaciones padre-hijo y calcular niveles
        asignaciones.forEach(asignacion => {
            const nodo = nodos[asignacion.id];

            if (asignacion.supervisor_id && nodos[asignacion.supervisor_id]) {
                const padre = nodos[asignacion.supervisor_id];
                padre.hijos.push(nodo);
                padre.capacidad.actual++;
                nodo.nivel_en_arbol = padre.nivel_en_arbol + 1;
            } else {
                raices.push(nodo);
            }
        });

        // Ordenar hijos en cada nodo
        Object.values(nodos).forEach(nodo => {
            nodo.hijos.sort((a, b) => {
                // Primero por nivel jerárquico, luego por nombre
                if (a.rol.nivel_jerarquico !== b.rol.nivel_jerarquico) {
                    return a.rol.nivel_jerarquico - b.rol.nivel_jerarquico;
                }
                return a.usuario.nombre.localeCompare(b.usuario.nombre);
            });
        });

        return raices;
    }

    // Calcular estadísticas del árbol
    calcularEstadisticasArbol(asignaciones) {
        const estadisticas = {
            por_rol: {},
            profundidad_maxima: 0,
            total_nodos: asignaciones.length,
            nodos_hoja: 0,
            factor_ramificacion_promedio: 0
        };

        // Estadísticas por rol
        asignaciones.forEach(asignacion => {
            const nombreRol = asignacion.Rol.nombre;
            if (!estadisticas.por_rol[nombreRol]) {
                estadisticas.por_rol[nombreRol] = {
                    cantidad: 0,
                    capacidad_promedio: 0,
                    capacidad_utilizada: 0
                };
            }
            estadisticas.por_rol[nombreRol].cantidad++;
        });

        return estadisticas;
    }

    // Buscar ruta desde un nodo hasta la raíz
    async buscarRutaHaciaRaiz(asignacionId) {
        try {
            const ruta = [];
            let asignacionActual = await db.Asignacion.findByPk(asignacionId, {
                include: [
                    {model: db.Usuario},
                    {model: db.Rol},
                    {model: db.Turno}
                ]
            });

            while (asignacionActual && ruta.length < 10) { // Límite para evitar loops
                ruta.unshift({
                    id: asignacionActual.id,
                    usuario: asignacionActual.Usuario,
                    rol: asignacionActual.Rol,
                    turno: asignacionActual.Turno,
                    fecha_asignacion: asignacionActual.fecha_asignacion
                });

                if (asignacionActual.supervisor_id) {
                    asignacionActual = await db.Asignacion.findByPk(asignacionActual.supervisor_id, {
                        include: [
                            {model: db.Usuario},
                            {model: db.Rol},
                            {model: db.Turno}
                        ]
                    });
                } else {
                    break;
                }
            }

            return {
                ruta,
                longitud: ruta.length,
                especialista: ruta[0] || null,
                subordinado: ruta[ruta.length - 1] || null
            };
        } catch (error) {
            throw new Error(`Error buscando ruta jerárquica: ${error.message}`);
        }
    }

    // Obtener todos los subordinados (directos e indirectos)
    async obtenerTodosLosSubordinados(supervisorId) {
        try {
            const todosLosSubordinados = [];
            const visitados = new Set();

            const buscarSubordinadosRecursivo = async (id) => {
                if (visitados.has(id)) return; // Evitar ciclos
                visitados.add(id);

                const subordinadosDirectos = await db.Asignacion.findAll({
                    where: {
                        supervisor_id: id,
                        activo: true
                    },
                    include: [
                        {model: db.Usuario},
                        {model: db.Rol},
                        {model: db.Turno}
                    ]
                });

                for (const subordinado of subordinadosDirectos) {
                    todosLosSubordinados.push({
                        id: subordinado.id,
                        usuario: subordinado.Usuario,
                        rol: subordinado.Rol,
                        turno: subordinado.Turno,
                        nivel_jerarquico: subordinado.Rol.nivel_jerarquico,
                        es_directo: id === supervisorId
                    });

                    // Buscar subordinados del subordinado
                    await buscarSubordinadosRecursivo(subordinado.id);
                }
            };

            await buscarSubordinadosRecursivo(supervisorId);

            return {
                supervisor_id: supervisorId,
                total_subordinados: todosLosSubordinados.length,
                subordinados_directos: todosLosSubordinados.filter(s => s.es_directo).length,
                subordinados_indirectos: todosLosSubordinados.filter(s => !s.es_directo).length,
                subordinados: todosLosSubordinados
            };
        } catch (error) {
            throw new Error(`Error obteniendo subordinados: ${error.message}`);
        }
    }

    // Validar que un movimiento no cree ciclos
    async validarMovimientoJerarquico(asignacionId, nuevoSupervisorId) {
        try {
            // Obtener ruta actual del nuevo supervisor hacia la raíz
            const rutaSupervisor = await this.buscarRutaHaciaRaiz(nuevoSupervisorId);
            const idsEnRuta = rutaSupervisor.ruta.map(asig => asig.id);

            // Verificar si la asignación a mover está en la ruta del supervisor
            if (idsEnRuta.includes(asignacionId)) {
                throw new Error('El movimiento crearía un ciclo en la jerarquía');
            }

            // Verificar niveles jerárquicos
            const asignacion = await db.Asignacion.findByPk(asignacionId, {
                include: [{model: db.Rol}]
            });

            const nuevoSupervisor = await db.Asignacion.findByPk(nuevoSupervisorId, {
                include: [{model: db.Rol}]
            });

            if (nuevoSupervisor.Rol.nivel_jerarquico >= asignacion.Rol.nivel_jerarquico) {
                throw new Error('El nuevo supervisor debe tener un nivel jerárquico menor');
            }

            return {
                movimiento_valido: true,
                profundidad_nueva: rutaSupervisor.longitud + 1,
                cambio_nivel: asignacion.Rol.nivel_jerarquico - nuevoSupervisor.Rol.nivel_jerarquico
            };
        } catch (error) {
            throw new Error(`Error validando movimiento jerárquico: ${error.message}`);
        }
    }

    // Generar reporte completo de jerarquía
    async generarReporteJerarquia(turnoId) {
        try {
            const arbol = await this.construirArbolJerarquico(turnoId);

            const reporte = {
                ...arbol,
                analisis: {
                    cobertura_roles: await this.analizarCoberturaRoles(turnoId),
                    balance_carga: await this.analizarBalanceCarga(turnoId),
                    puntos_criticos: await this.identificarPuntosCriticos(turnoId),
                    eficiencia_estructura: await this.calcularEficienciaEstructura(turnoId)
                },
                recomendaciones: []
            };

            // Generar recomendaciones basadas en el análisis
            reporte.recomendaciones = this.generarRecomendaciones(reporte.analisis);

            return reporte;
        } catch (error) {
            throw new Error(`Error generando reporte de jerarquía: ${error.message}`);
        }
    }

    // Analizar cobertura de roles
    async analizarCoberturaRoles(turnoId) {
        const asignaciones = await db.Asignacion.findAll({
            where: {
                [Op.or]: [{turno_id: turnoId}, {turno_id: null}],
                activo: true
            },
            include: [{model: db.Rol}]
        });

        const roles = await db.Rol.findAll({where: {activo: true}});
        const cobertura = {};

        roles.forEach(rol => {
            const cantidad = asignaciones.filter(a => a.rol_id === rol.id).length;
            cobertura[rol.nombre] = {
                cantidad_actual: cantidad,
                requerido_minimo: rol.nivel_jerarquico <= 2 ? 1 : 0, // Al menos 1 especialista y 1 jefe
                estado: cantidad >= (rol.nivel_jerarquico <= 2 ? 1 : 0) ? 'suficiente' : 'insuficiente'
            };
        });

        return cobertura;
    }

    // Analizar balance de carga
    async analizarBalanceCarga(turnoId) {
        const query = `
      SELECT 
        supervisor.id as supervisor_id,
        u.nombre as supervisor_nombre,
        r.nombre as rol,
        COUNT(subordinados.id) as cantidad_subordinados,
        CASE 
          WHEN r.id = 1 THEN 10  -- especialista
          WHEN r.id = 2 THEN 5   -- jefe
          WHEN r.id = 3 THEN 10  -- supervisor
          ELSE 0
        END as capacidad_maxima
      FROM asignaciones supervisor
      JOIN usuarios u ON supervisor.usuario_id = u.id
      JOIN roles r ON supervisor.rol_id = r.id
      LEFT JOIN asignaciones subordinados ON supervisor.id = subordinados.supervisor_id 
        AND subordinados.activo = TRUE
      WHERE supervisor.activo = TRUE 
        AND (supervisor.turno_id = :turnoId OR supervisor.turno_id IS NULL)
        AND r.nivel_jerarquico <= 3
      GROUP BY supervisor.id, u.nombre, r.nombre, r.id
      ORDER BY r.nivel_jerarquico, cantidad_subordinados DESC
    `;

        const resultados = await db.sequelize.query(query, {
            replacements: {turnoId},
            type: db.Sequelize.QueryTypes.SELECT
        });

        return resultados.map(r => ({
            supervisor_id: r.supervisor_id,
            supervisor_nombre: r.supervisor_nombre,
            rol: r.rol,
            carga_actual: parseInt(r.cantidad_subordinados),
            capacidad_maxima: parseInt(r.capacidad_maxima),
            porcentaje_utilizacion: r.capacidad_maxima > 0
                ? Math.round((r.cantidad_subordinados / r.capacidad_maxima) * 100)
                : 0,
            estado: r.cantidad_subordinados >= r.capacidad_maxima ? 'sobrecargado' :
                r.cantidad_subordinados >= (r.capacidad_maxima * 0.8) ? 'cerca_limite' : 'normal'
        }));
    }

    // Identificar puntos críticos
    async identificarPuntosCriticos(turnoId) {
        const puntosCriticos = [];

        // Supervisores sobrecargados
        const sobrecargados = await this.analizarBalanceCarga(turnoId);
        sobrecargados
            .filter(s => s.estado === 'sobrecargado')
            .forEach(s => {
                puntosCriticos.push({
                    tipo: 'sobrecarga',
                    severidad: 'alta',
                    descripcion: `${s.rol} ${s.supervisor_nombre} está sobrecargado (${s.carga_actual}/${s.capacidad_maxima})`,
                    supervisor_id: s.supervisor_id
                });
            });

        // Puntos únicos de falla (personas sin respaldo)
        const especialistas = await db.Asignacion.count({
            where: {rol_id: this.ROLES.ESPECIALISTA, activo: true}
        });

        if (especialistas === 1) {
            puntosCriticos.push({
                tipo: 'punto_unico_falla',
                severidad: 'critica',
                descripcion: 'Solo hay un especialista activo - punto único de falla',
                recomendacion: 'Asignar especialista adicional'
            });
        }

        return puntosCriticos;
    }

    // Calcular eficiencia de la estructura
    async calcularEficienciaEstructura(turnoId) {
        const asignaciones = await db.Asignacion.findAll({
            where: {
                [Op.or]: [{turno_id: turnoId}, {turno_id: null}],
                activo: true
            },
            include: [{model: db.Rol}]
        });

        const totalPersonas = asignaciones.length;
        const codificadores = asignaciones.filter(a => a.rol_id === this.ROLES.CODIFICADOR).length;
        const gestores = totalPersonas - codificadores; // Especialistas, jefes, supervisores

        return {
            total_personas: totalPersonas,
            codificadores: codificadores,
            gestores: gestores,
            ratio_gestion: totalPersonas > 0 ? (gestores / totalPersonas * 100).toFixed(1) : 0,
            ratio_productivo: totalPersonas > 0 ? (codificadores / totalPersonas * 100).toFixed(1) : 0,
            eficiencia: codificadores >= gestores ? 'buena' : 'mejorable'
        };
    }

    // Generar recomendaciones
    generarRecomendaciones(analisis) {
        const recomendaciones = [];

        // Recomendaciones de balance de carga
        analisis.balance_carga
            .filter(b => b.estado === 'sobrecargado')
            .forEach(supervisor => {
                recomendaciones.push({
                    tipo: 'redistribucion',
                    prioridad: 'alta',
                    descripcion: `Redistribuir carga del ${supervisor.rol} ${supervisor.supervisor_nombre}`,
                    accion: `Mover ${supervisor.carga_actual - supervisor.capacidad_maxima} subordinados a otro supervisor`
                });
            });

        // Recomendaciones de eficiencia
        if (analisis.eficiencia_estructura.ratio_gestion > 50) {
            recomendaciones.push({
                tipo: 'estructura',
                prioridad: 'media',
                descripcion: 'Alto ratio de gestión detectado',
                accion: 'Considerar reducir niveles jerárquicos o aumentar codificadores'
            });
        }

        return recomendaciones;
    }
}

module.exports = new JerarquiaUtils();