import jwt from 'jsonwebtoken';
import { config } from '../config.js';

export function signToken(user) {
  return jwt.sign(
    {
      sub: user.id,
      email: user.email,
      role: user.role,
    },
    config.jwtSecret,
    { expiresIn: config.jwtExpiresIn }
  );
}

export function requireAuth(db) {
  return (req, res, next) => {
    const header = req.headers.authorization || '';
    const match = header.match(/^Bearer\s+(.+)$/i);
    if (!match) {
      return res.status(401).json({
        error: 'UNAUTHORIZED',
        message: 'Authentication required. Please log in.',
      });
    }

    try {
      const payload = jwt.verify(match[1], config.jwtSecret);
      const user = db
        .prepare('SELECT id, name, email, role, department, created_at FROM users WHERE id = ?')
        .get(payload.sub);

      if (!user) {
        return res.status(401).json({
          error: 'UNAUTHORIZED',
          message: 'User account no longer exists.',
        });
      }

      req.user = user;
      return next();
    } catch {
      return res.status(401).json({
        error: 'INVALID_TOKEN',
        message: 'Your session has expired or is invalid. Please log in again.',
      });
    }
  };
}

export function requireRole(...allowedRoles) {
  return (req, res, next) => {
    if (!req.user) {
      return res.status(401).json({
        error: 'UNAUTHORIZED',
        message: 'Authentication required.',
      });
    }
    if (!allowedRoles.includes(req.user.role)) {
      return res.status(403).json({
        error: 'FORBIDDEN',
        message: `Access denied. This action requires role: ${allowedRoles.join(' or ')}. Your role is ${req.user.role}.`,
      });
    }
    return next();
  };
}
