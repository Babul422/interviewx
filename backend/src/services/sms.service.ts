
import crypto from 'crypto';
import { Types } from 'mongoose';
import { env } from '../config/env.js';
import { PhoneOtp } from '../models/PhoneOtp.js';
import { User } from '../models/User.js';
import { BadRequestError } from '../errors/AppError.js';

export interface SmsDispatchResult {
  sent: boolean;
  cooldownSeconds: number;
}

export interface SmsVerifyResult {
  verified: boolean;
  phoneReady: boolean;
}

export class SmsService {
  /**
   * Generates a keyed HMAC-SHA256 hash of the phone and OTP to prevent tampering.
   */
  public hashOtp(phone: string, otp: string): string {
    return crypto
      .createHmac('sha256', env.OTP_SECRET)
      .update(`${phone}:${otp}`)
      .digest('hex');
  }

  /**
   * Generates a cryptographically strong 6-digit numeric OTP.
   */
  public generateSecureOtp(): string {
    return crypto.randomInt(100000, 1000000).toString();
  }

  /**
   * Mock / Provider SMS Dispatcher.
   * Logs only in non-production environments for testing; never returns or logs OTP in production.
   */
  public async dispatchSms(phone: string, otp: string): Promise<void> {
    if (env.NODE_ENV === 'production') {
      // In production, integrate with SMS provider (e.g., Twilio, AWS SNS)
      // OTP values are NEVER logged or output in production.
      return;
    }

    if (process.env.NODE_ENV !== 'test') {
      console.log(`[SMS-MOCK] Dispatching OTP to ${phone}: [SECRET_CODE: ${otp}]`);
    }
  }

  /**
   * Initiates phone verification, enforcing:
   * 1. User-level cooldown (60s) & hourly rate limit (max 3/hr) with atomic conditional locking.
   * 2. Phone-level cooldown (60s) & hourly rate limit (max 3/hr) with atomic conditional locking.
   * 3. IP-level rate limiting (max 10/hr).
   */
  public async sendOtp(
    userId: Types.ObjectId,
    phone: string,
    ipAddress?: string
  ): Promise<SmsDispatchResult> {
    const now = new Date();
    const sixtySecondsAgo = new Date(now.getTime() - 60 * 1000);
    const oneHourAgo = new Date(now.getTime() - 60 * 60 * 1000);

    // =========================================================================
    // 1. IP-LEVEL RATE LIMITING (Max 10 requests / hour per IP)
    // =========================================================================
    if (ipAddress) {
      const ipRequestCount = await PhoneOtp.countDocuments({
        ipAddress,
        lastSentAt: { $gte: oneHourAgo }
      });
      if (ipRequestCount >= 10) {
        throw new BadRequestError('Hourly verification limit exceeded for this network. Please try again later.');
      }
    }

    // =========================================================================
    // 2. USER-LEVEL RATE LIMITING & ATOMIC COOLDOWN
    // =========================================================================
    const user = await User.findById(userId);
    if (!user) {
      throw new BadRequestError('Authenticated user account not found');
    }

    // Check user hourly limit
    let userHourlyCount = 1;
    let userHourWindowStart = now;

    if (user.otpHourWindowStart && user.otpHourWindowStart.getTime() > oneHourAgo.getTime()) {
      if ((user.otpHourlyCount ?? 0) >= 3) {
        throw new BadRequestError('Hourly verification limit exceeded for this account. Please try again later.');
      }
      userHourlyCount = (user.otpHourlyCount ?? 0) + 1;
      userHourWindowStart = user.otpHourWindowStart;
    }

    // Atomic user cooldown lock against concurrent requests
    const lockedUser = await User.findOneAndUpdate(
      {
        _id: userId,
        $or: [
          { lastOtpSentAt: { $exists: false } },
          { lastOtpSentAt: { $lt: sixtySecondsAgo } }
        ]
      },
      {
        $set: {
          lastOtpSentAt: now,
          otpHourlyCount: userHourlyCount,
          otpHourWindowStart: userHourWindowStart
        }
      },
      { new: true }
    );

    if (!lockedUser) {
      const elapsed = user.lastOtpSentAt ? (now.getTime() - user.lastOtpSentAt.getTime()) / 1000 : 0;
      const remaining = Math.max(1, Math.ceil(60 - elapsed));
      throw new BadRequestError(`Please wait ${remaining} second(s) before requesting another code`);
    }

    // =========================================================================
    // 3. PHONE-LEVEL RATE LIMITING & ATOMIC COOLDOWN
    // =========================================================================
    const existingPhone = await PhoneOtp.findOne({ phone });

    let phoneHourlyCount = 1;
    let phoneHourWindowStart = now;

    if (existingPhone) {
      // Check phone cooldown
      const timeSincePhoneLast = (now.getTime() - existingPhone.lastSentAt.getTime()) / 1000;
      if (timeSincePhoneLast < 60) {
        const remaining = Math.ceil(60 - timeSincePhoneLast);
        // Rollback user lock if phone check fails
        await User.findByIdAndUpdate(userId, {
          $set: {
            lastOtpSentAt: user.lastOtpSentAt,
            otpHourlyCount: user.otpHourlyCount,
            otpHourWindowStart: user.otpHourWindowStart
          }
        });
        throw new BadRequestError(`Please wait ${remaining} second(s) before requesting another code to this number`);
      }

      // Check phone hourly limit
      if (existingPhone.hourWindowStart.getTime() > oneHourAgo.getTime()) {
        if (existingPhone.hourlyCount >= 3) {
          // Rollback user lock if phone limit exceeded
          await User.findByIdAndUpdate(userId, {
            $set: {
              lastOtpSentAt: user.lastOtpSentAt,
              otpHourlyCount: user.otpHourlyCount,
              otpHourWindowStart: user.otpHourWindowStart
            }
          });
          throw new BadRequestError('Hourly verification limit exceeded for this phone number. Please try again later.');
        }
        phoneHourlyCount = existingPhone.hourlyCount + 1;
        phoneHourWindowStart = existingPhone.hourWindowStart;
      }
    }

    // Generate secure 6-digit OTP and keyed hash
    const otp = this.generateSecureOtp();
    const otpHash = this.hashOtp(phone, otp);
    const otpExpiresAt = new Date(now.getTime() + 5 * 60 * 1000); // 5-minute code lifetime
    const expiresAt = new Date(now.getTime() + 60 * 60 * 1000); // 1-hour record TTL for rate tracking

    if (existingPhone) {
      // Atomic conditional update on phone cooldown
      const updatedPhone = await PhoneOtp.findOneAndUpdate(
        {
          phone,
          lastSentAt: { $lt: sixtySecondsAgo }
        },
        {
          $set: {
            userId,
            otpHash,
            attempts: 0,
            lastSentAt: now,
            hourlyCount: phoneHourlyCount,
            hourWindowStart: phoneHourWindowStart,
            otpExpiresAt,
            expiresAt,
            ipAddress
          }
        },
        { new: true }
      );

      if (!updatedPhone) {
        throw new BadRequestError('Please wait before requesting another code to this number');
      }
    } else {
      try {
        await PhoneOtp.create({
          userId,
          phone,
          otpHash,
          attempts: 0,
          lastSentAt: now,
          hourlyCount: 1,
          hourWindowStart: now,
          otpExpiresAt,
          expiresAt,
          ipAddress
        });
      } catch (err: any) {
        if (err.code === 11000) {
          // Concurrent insert collision
          throw new BadRequestError('Concurrent verification request detected. Please try again.');
        }
        throw err;
      }
    }

    await this.dispatchSms(phone, otp);

    return {
      sent: true,
      cooldownSeconds: 60
    };
  }

  /**
   * Verifies the submitted OTP against the keyed hash with atomic attempt counting (max 3 attempts).
   * Code is immediately invalidated if expired or if 3 failed attempts are reached.
   */
  public async verifyOtp(
    userId: Types.ObjectId,
    phone: string,
    code: string
  ): Promise<SmsVerifyResult> {
    const now = new Date();
    const record = await PhoneOtp.findOne({
      userId,
      phone,
      otpExpiresAt: { $gt: now }
    });

    if (!record) {
      throw new BadRequestError('Verification code expired or not requested for this phone number');
    }

    // Check brute-force attempt boundary before comparison
    if (record.attempts >= 3) {
      await PhoneOtp.deleteOne({ _id: record._id });
      throw new BadRequestError('Maximum verification attempts exceeded. Please request a new code.');
    }

    const submittedHash = this.hashOtp(phone, code);
    const submittedBuf = Buffer.from(submittedHash);
    const storedBuf = Buffer.from(record.otpHash);

    const matches =
      submittedBuf.length === storedBuf.length &&
      crypto.timingSafeEqual(submittedBuf, storedBuf);

    if (!matches) {
      // Atomic increment of failed attempts to prevent race conditions
      const updated = await PhoneOtp.findOneAndUpdate(
        { _id: record._id },
        { $inc: { attempts: 1 } },
        { new: true }
      );

      if (!updated || updated.attempts >= 3) {
        await PhoneOtp.deleteOne({ _id: record._id });
        throw new BadRequestError('Invalid code. Maximum attempts reached, code has been invalidated.');
      }

      const remaining = 3 - updated.attempts;
      throw new BadRequestError(`Invalid verification code. ${remaining} attempt(s) remaining.`);
    }

    // Success: consume OTP record immediately
    await PhoneOtp.deleteOne({ _id: record._id });

    // Update user profile with verified phone
    await User.findByIdAndUpdate(userId, {
      phone,
      phoneVerified: true
    });

    return {
      verified: true,
      phoneReady: true
    };
  }
}

export const smsService = new SmsService();
