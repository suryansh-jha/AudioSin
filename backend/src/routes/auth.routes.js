import express from 'express';
import * as authController from '../controllers/auth.controller.js';

const router = express.Router();

// When someone sends a POST request to /register, run the register controller
router.post('/register', authController.register);

export default router;