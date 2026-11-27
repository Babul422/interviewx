import { Router } from 'express';
import { catalogController } from '../controllers/catalog.controller.js';

export const catalogRouter = Router();

// Public catalog endpoint: /api/v1/catalog
catalogRouter.get('/', catalogController.getCatalog);

