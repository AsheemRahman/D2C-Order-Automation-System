import { Response } from 'express';
import jwt from 'jsonwebtoken';
import { User, IUser } from '../models/User';
import { ENV } from '../config/env';
import { AuthenticatedRequest } from '../middleware/auth.middleware';
import { logAuditEvent } from '../services/audit.service';
import { STATUS_CODES } from "../constants/statusCode";


const generateToken = (user: IUser): string => {
  return jwt.sign(
    {
      id: user._id,
      email: user.email,
      role: user.role,
      name: user.name,
    },
    ENV.JWT_SECRET,
    { expiresIn: '7d' }
  );
};

export const login = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const { email, password } = req.body;

    const user = await User.findOne({ email: email.toLowerCase() });
    if (!user) {
      res.status(STATUS_CODES.UNAUTHORIZED).json({ success: false, message: 'Invalid email or password.' });
      return;
    }

    if (!user.isActive) {
      res.status(STATUS_CODES.FORBIDDEN).json({ success: false, message: 'Your account has been deactivated.' });
      return;
    }

    const isMatch = await user.comparePassword(password);
    if (!isMatch) {
      res.status(STATUS_CODES.UNAUTHORIZED).json({ success: false, message: 'Invalid email or password.' });
      return;
    }

    const token = generateToken(user);

    await logAuditEvent({
      action: 'USER_LOGIN',
      entityType: 'User',
      entityId: user._id.toString(),
      user,
      details: `User logged in from web portal`,
    });

    res.status(STATUS_CODES.OK).json({
      success: true,
      message: 'Login successful',
      data: {
        token,
        user: {
          id: user._id,
          name: user.name,
          email: user.email,
          role: user.role,
          department: user.department,
          phone: user.phone,
        },
      },
    });
  } catch (error: any) {
    res.status(STATUS_CODES.INTERNAL_SERVER_ERROR).json({ success: false, message: error.message });
  }
};

export const getMe = async (req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    if (!req.user) {
      res.status(STATUS_CODES.UNAUTHORIZED).json({ success: false, message: 'Not authenticated' });
      return;
    }

    res.status(STATUS_CODES.OK).json({
      success: true,
      data: {
        id: req.user._id,
        name: req.user.name,
        email: req.user.email,
        role: req.user.role,
        department: req.user.department,
        phone: req.user.phone,
      },
    });
  } catch (error: any) {
    res.status(STATUS_CODES.INTERNAL_SERVER_ERROR).json({ success: false, message: error.message });
  }
};

export const getEmployees = async (_req: AuthenticatedRequest, res: Response): Promise<void> => {
  try {
    const employees = await User.find({ isActive: true })
      .select('_id name email role department phone')
      .sort({ name: 1 });

    res.status(STATUS_CODES.OK).json({
      success: true,
      data: employees,
    });
  } catch (error: any) {
    res.status(STATUS_CODES.INTERNAL_SERVER_ERROR).json({ success: false, message: error.message });
  }
};
