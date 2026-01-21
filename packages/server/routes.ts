import express from 'express';
import type { Request, Response } from 'express';
import { chatController } from './controllers/chat.controller';
import { never } from 'zod';
import { PrismaClient } from './generated/prisma';
import { reviewController } from './controllers/review.controller';

const router = express.Router();

router.get('/', (req: Request, res: Response) => {
   res.send(`hello world!`);
});

router.get('/hello', (req: Request, res: Response) => {
   res.json({ message: 'Hello World!' });
});

router.post('/chat', chatController.sendMessage);

router.get('/products/:id/reviews', reviewController.getReviews);
router.post(
   '/products/:id/reviews/summarize',
   reviewController.summarizeReviews
);

export default router;