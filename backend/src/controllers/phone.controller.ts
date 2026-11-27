import { Request, Response, NextFunction } from 'express';
import { smsService } from '../services/sms.service.js';
import { PhoneStartInput, PhoneVerifyInput } from '../schemas/phone.schema.js';

export class PhoneController {
  /**
   * POST /api/v1/auth/phone/start
   * Dispatches 6-digit SMS OTP, enforcing cooldown and rate limits.
   */
  public async startVerification(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { phone } = req.body as PhoneStartInput;
      const userId = req.user!._id;
      const clientIp =
        (req.headers['x-forwarded-for'] as string)?.split(',')[0]?.trim() ||
        req.ip ||
        req.socket.remoteAddress;

      const result = await smsService.sendOtp(userId, phone, clientIp);

      res.status(200).json(result);
    } catch (error) {
      next(error);
    }
  }

  /**
   * POST /api/v1/auth/phone/verify
   * Validates 6-digit OTP and marks user phone verified.
   */
  public async verifyCode(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { phone, code } = req.body as PhoneVerifyInput;
      const userId = req.user!._id;

      const result = await smsService.verifyOtp(userId, phone, code);

      res.status(200).json(result);
    } catch (error) {
      next(error);
    }
  }
}

export const phoneController = new PhoneController();

