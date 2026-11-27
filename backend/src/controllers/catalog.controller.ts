import { Request, Response } from 'express';

export class CatalogController {
  /**
   * GET /api/v1/catalog
   * Public catalog of companies, round formats, difficulties, and coding languages.
   */
  public getCatalog(_req: Request, res: Response): void {
    res.status(200).json({
      companies: [
        { id: 'google', name: 'Google', tagline: 'Algorithmic purity & edge cases' },
        { id: 'amazon', name: 'Amazon', tagline: 'DSA & Customer Obsession' },
        { id: 'microsoft', name: 'Microsoft', tagline: 'Modular code & clean decomposition' },
        { id: 'general', name: 'General Tech', tagline: 'Core algorithmic problem solving' }
      ],
      rounds: [
        { id: 'dsa', name: 'Live DSA Coding', requiresResume: false },
        { id: 'resume', name: 'Resume Deep-Dive', requiresResume: true },
        { id: 'behavioral', name: 'Behavioral Leadership', requiresResume: false }
      ],
      difficulties: [
        { id: 'easy', name: 'Warm-up', description: 'Patient, friendly, hints available' },
        { id: 'medium', name: 'Real round', description: 'Cross-examines choices & trade-offs' },
        { id: 'hard', name: 'Bar-raiser', description: 'Demands optimal complexity before code' }
      ],
      languages: ['python', 'cpp', 'java', 'javascript']
    });
  }
}

export const catalogController = new CatalogController();

