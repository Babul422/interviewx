import { Router } from 'express';
import { healthRouter } from './health.routes.js';
import { authRouter } from './auth.routes.js';
import { userRouter } from './user.routes.js';
import { profileRouter } from './profile.routes.js';
import { catalogRouter } from './catalog.routes.js';
import { sessionRoutes } from './session.routes.js';
import { internalRouter } from './internal.routes.js';
import { adminRoutes } from './admin.routes.js';

export const apiV1Router = Router();

// Health routes: /api/v1/health/*
apiV1Router.use('/health', healthRouter);

// Authentication routes: /api/v1/auth/*
apiV1Router.use('/auth', authRouter);

// User account routes: /api/v1/users/*
apiV1Router.use('/users', userRouter);

// Candidate profile routes: /api/v1/profile/*
apiV1Router.use('/profile', profileRouter);

// Interview catalog routes: /api/v1/catalog
apiV1Router.use('/catalog', catalogRouter);

// Interview session routes: /api/v1/sessions/*
apiV1Router.use('/sessions', sessionRoutes);

// Internal S2S routes (AI Agent Worker): /api/v1/internal/*
apiV1Router.use('/internal', internalRouter);

// Admin Question Bank management routes: /api/v1/admin/*
apiV1Router.use('/admin', adminRoutes);
