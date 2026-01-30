class PaginationMiddleware {
    static paginate(req, res, next) {
        const page = parseInt(req.query.page) || 1;
        const limit = parseInt(req.query.limit) || 10;
        const offset = (page - 1) * limit;

        // Validar límites
        if (limit > 100) {
            return res.status(400).json({
                success: false,
                message: 'Límite máximo de 100 registros por página'
            });
        }

        if (page < 1) {
            return res.status(400).json({
                success: false,
                message: 'Número de página debe ser mayor a 0'
            });
        }

        req.pagination = {
            page,
            limit,
            offset,
            sortBy: req.query.sortBy || 'id',
            sortOrder: req.query.sortOrder || 'ASC'
        };

        // Función helper para respuesta paginada
        res.paginatedJson = function (data, total) {
            const totalPages = Math.ceil(total / limit);

            return this.json({
                success: true,
                data,
                pagination: {
                    current_page: page,
                    per_page: limit,
                    total_records: total,
                    total_pages: totalPages,
                    has_next: page < totalPages,
                    has_prev: page > 1,
                    next_page: page < totalPages ? page + 1 : null,
                    prev_page: page > 1 ? page - 1 : null
                }
            });
        };

        next();
    }
}

module.exports = PaginationMiddleware;