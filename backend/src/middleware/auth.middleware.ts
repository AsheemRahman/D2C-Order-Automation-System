import { Request, Response, NextFunction } from 'express';
import jwt from 'jsonwebtoken';
import { ENV } from '../config/env';
import { User, IUser, UserRole } from '../models/User';
import { STATUS_CODES } from "../constants/statusCode";


export interface AuthenticatedRequest extends Request {
  user?: IUser;
}

export const authenticate = async (req: AuthenticatedRequest, res: Response, next: NextFunction): Promise<void> => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      res.status(STATUS_CODES.UNAUTHORIZED).json({ success: false, message: 'Authentication required. No token provided.' });
      return;
    }

    const token = authHeader.split(' ')[1];
    const decoded = jwt.verify(token, ENV.JWT_SECRET) as { id: string; email: string; role: string };

    const user = await User.findById(decoded.id).select('-password');
    if (!user || !user.isActive) {
      res.status(STATUS_CODES.UNAUTHORIZED).json({ success: false, message: 'User account is deactivated or not found.' });
      return;
    }

    req.user = user;
    next();
  } catch (error: any) {
    res.status(STATUS_CODES.UNAUTHORIZED).json({ success: false, message: 'Invalid or expired token.' });
  }
};

export const requireRoles = (roles: UserRole[]) => {
  return (req: AuthenticatedRequest, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(STATUS_CODES.UNAUTHORIZED).json({ success: false, message: 'Unauthorized. Please sign in.' });
      return;
    }

    if (!roles.includes(req.user.role)) {
      res.status(STATUS_CODES.FORBIDDEN).json({
        success: false,
        message: `Forbidden. Role '${req.user.role}' lacks permissions for this action. Required: ${roles.join(', ')}`,
      });
      return;
    }

    next();
  };
};
