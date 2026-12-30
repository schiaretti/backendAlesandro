import jwt from 'jsonwebtoken';

const auth = (req, res, next) => {
    if (!process.env.JWT_SECRET) {
        return res.status(500).json({
            success: false,
            message: 'Erro interno no servidor',
            code: 'INTERNAL_SERVER_ERROR'
        });
    }

    const token = req.headers['authorization']?.split(' ')[1] ||
                 req.headers['x-auth-token'] ||
                 req.cookies?.token;

    if (!token) {
        return res.status(401).json({
            success: false,
            message: 'Autenticação necessária',
            code: 'MISSING_AUTH'
        });
    }

    try {
        const decoded = jwt.verify(token, process.env.JWT_SECRET);
        req.usuario = {
            id: decoded.id,
            nivel: decoded.nivel
        };
        next();
    } catch (error) {
        return res.status(403).json({
            success: false,
            message: 'Token inválido ou expirado',
            code: 'INVALID_TOKEN'
        });
    }
};
export default auth;
