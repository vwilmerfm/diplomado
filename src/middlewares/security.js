const helmet = require('helmet');
const rateLimit = require('express-rate-limit');

class SecurityMiddleware {
    static helmet() {
        return helmet({
            contentSecurityPolicy: {
                directives: {
                    defaultSrc: ["'self'"],
                    styleSrc: ["'self'", "'unsafe-inline'"],
                    scriptSrc: ["'self'"],
                    imgSrc: ["'self'", "data:", "https:"],
                },
            },
            crossOriginEmbedderPolicy: false,
            hsts: {
                maxAge: 31536000,
                includeSubDomains: true,
                preload: true
            }
        });
    }

    static rateLimiters() {
        return {
            general: rateLimit({
                windowMs: 15 * 60 * 1000, // 15 minutos
                max: 100,
                message: {
                    success: false,
                    message: 'Demasiadas solicitudes, intenta más tarde'
                },
                standardHeaders: true,
                legacyHeaders: false
            }),

            auth: rateLimit({
                windowMs: 15 * 60 * 1000,
                max: 5,
                skipSuccessfulRequests: true,
                message: {
                    success: false,
                    message: 'Demasiados intentos de autenticación'
                }
            }),

            api: rateLimit({
                windowMs: 1 * 60 * 1000, // 1 minuto
                max: 60,
                message: {
                    success: false,
                    message: 'Límite de API excedido'
                }
            }),

            emergencias: rateLimit({
                windowMs: 10 * 60 * 1000, // 10 minutos
                max: 3,
                message: {
                    success: false,
                    message: 'Demasiadas emergencias reportadas'
                }
            })
        };
    }

    static sanitizeInput(req, res, next) {
        // Sanitizar entrada básica
        if (req.body) {
            Object.keys(req.body).forEach(key => {
                if (typeof req.body[key] === 'string') {
                    // Remover caracteres potencialmente peligrosos
                    req.body[key] = req.body[key]
                        .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, '')
                        .replace(/javascript:/gi, '')
                        .replace(/on\w+\s*=/gi, '');
                }
            });
        }
        next();
    }

    static ipWhitelist(allowedIPs) {
        return (req, res, next) => {
            const clientIP = req.ip || req.connection.remoteAddress;

            if (allowedIPs && allowedIPs.length > 0 && !allowedIPs.includes(clientIP)) {
                return res.status(403).json({
                    success: false,
                    message: 'IP no autorizada'
                });
            }

            next();
        };
    }
}

module.exports = SecurityMiddleware;