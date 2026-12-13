import { z } from 'zod';

const chatMessage = z.object({
  role: z.enum(['user', 'assistant']),
  content: z.string().trim().min(1).max(2000),
});

const sendMessage = z.object({
  messages: z.array(chatMessage).min(1).max(20),
});

export { sendMessage };
