import multer from 'multer';
import { Request, Response, NextFunction } from 'express';
import { BadRequestError } from '../errors/AppError.js';

// Enforce 2 MB strict limit at streaming level
const MAX_FILE_SIZE = 2 * 1024 * 1024; // 2,097,152 bytes

const memoryStorage = multer.memoryStorage();

const upload = multer({
  storage: memoryStorage,
  limits: {
    fileSize: MAX_FILE_SIZE,
    files: 1
  },
  fileFilter: (_req, file, cb) => {
    // Basic MIME check; deep magic bytes validation performed in service
    if (file.mimetype === 'application/pdf' || file.originalname.toLowerCase().endsWith('.pdf')) {
      cb(null, true);
    } else {
      cb(new BadRequestError('Only PDF documents are allowed (.pdf)'));
    }
  }
}).single('file');

export function resumeUploadMiddleware(req: Request, res: Response, next: NextFunction): void {
  upload(req, res, (err) => {
    if (err instanceof multer.MulterError) {
      if (err.code === 'LIMIT_FILE_SIZE') {
        return next(new BadRequestError(`File size exceeds strict 2 MB limit (max ${MAX_FILE_SIZE} bytes)`));
      }
      return next(new BadRequestError(`File upload error: ${err.message}`));
    }
    if (err) {
      return next(err);
    }
    if (!req.file) {
      return next(new BadRequestError('Missing required file in multipart field "file"'));
    }
    next();
  });
}

