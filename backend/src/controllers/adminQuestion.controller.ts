import { Request, Response, NextFunction } from 'express';
import { Types } from 'mongoose';
import { Question } from '../models/Question.js';
import { BadRequestError, NotFoundError } from '../errors/AppError.js';
import { seedQuestionBank } from '../seeds/questionBank.seed.js';

export class AdminQuestionController {
  /**
   * GET /api/v1/admin/questions
   * Lists questions with pagination and filters.
   */
  public async getQuestions(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const {
        roundType,
        difficulty,
        status,
        company,
        role,
        search,
        page = '1',
        limit = '20'
      } = req.query;

      const filter: Record<string, any> = {};

      if (roundType) filter.roundType = roundType;
      if (difficulty) filter.difficulty = difficulty;
      if (status) filter.status = status;
      if (company) filter.companies = (company as string).toLowerCase();
      if (role) filter.roles = (role as string).toLowerCase();
      if (search) {
        filter.$or = [
          { title: { $regex: search as string, $options: 'i' } },
          { slug: { $regex: search as string, $options: 'i' } },
          { category: { $regex: search as string, $options: 'i' } }
        ];
      }

      const pageNum = Math.max(1, parseInt(page as string, 10) || 1);
      const limitNum = Math.min(100, Math.max(1, parseInt(limit as string, 10) || 20));
      const skip = (pageNum - 1) * limitNum;

      const [questions, total] = await Promise.all([
        Question.find(filter)
          .sort({ createdAt: -1 })
          .skip(skip)
          .limit(limitNum),
        Question.countDocuments(filter)
      ]);

      res.status(200).json({
        questions,
        pagination: {
          page: pageNum,
          limit: limitNum,
          total,
          pages: Math.ceil(total / limitNum)
        }
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * GET /api/v1/admin/questions/:id
   * Admin can view full question details, including hidden test cases.
   */
  public async getQuestionById(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      if (!Types.ObjectId.isValid(id)) {
        throw new BadRequestError('Invalid question ID format');
      }

      // Explicitly select hiddenTestCases which has select: false
      const question = await Question.findById(id).select('+hiddenTestCases');
      if (!question) {
        throw new NotFoundError('Question not found');
      }

      res.status(200).json({ question });
    } catch (error) {
      next(error);
    }
  }

  /**
   * POST /api/v1/admin/questions
   * Creates a new question in the question bank.
   */
  public async createQuestion(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const data = req.body;
      if (!data.title || !data.slug || !data.description || !data.roundType || !data.difficulty) {
        throw new BadRequestError('Missing required fields: title, slug, description, roundType, difficulty');
      }

      const existing = await Question.findOne({ slug: data.slug.toLowerCase().trim() });
      if (existing) {
        throw new BadRequestError(`Question with slug "${data.slug}" already exists`);
      }

      const question = await Question.create({
        ...data,
        slug: data.slug.toLowerCase().trim()
      });

      res.status(201).json({ question });
    } catch (error) {
      next(error);
    }
  }

  /**
   * PUT /api/v1/admin/questions/:id
   * Updates an existing question.
   */
  public async updateQuestion(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      if (!Types.ObjectId.isValid(id)) {
        throw new BadRequestError('Invalid question ID format');
      }

      const updated = await Question.findByIdAndUpdate(id, req.body, {
        new: true,
        runValidators: true
      });

      if (!updated) {
        throw new NotFoundError('Question not found');
      }

      res.status(200).json({ question: updated });
    } catch (error) {
      next(error);
    }
  }

  /**
   * DELETE /api/v1/admin/questions/:id
   * Soft archives a question by setting status to 'archived'.
   */
  public async deleteQuestion(req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const { id } = req.params;
      if (!Types.ObjectId.isValid(id)) {
        throw new BadRequestError('Invalid question ID format');
      }

      const question = await Question.findByIdAndUpdate(
        id,
        { status: 'archived' },
        { new: true }
      );

      if (!question) {
        throw new NotFoundError('Question not found');
      }

      res.status(200).json({
        message: 'Question archived successfully',
        question
      });
    } catch (error) {
      next(error);
    }
  }

  /**
   * POST /api/v1/admin/questions/seed
   * Seeds default curated questions idempotently.
   */
  public async seedQuestions(_req: Request, res: Response, next: NextFunction): Promise<void> {
    try {
      const result = await seedQuestionBank();
      res.status(200).json({
        message: 'Question bank seeded successfully',
        ...result
      });
    } catch (error) {
      next(error);
    }
  }
}

export const adminQuestionController = new AdminQuestionController();

