import Category from '../models/Category.js';
import getOpenAIClient from '../config/openai.js';
import ApiError from '../utils/ApiError.js';
import ApiResponse from '../utils/ApiResponse.js';
import asyncHandler from '../utils/asyncHandler.js';

const MODEL = process.env.OPENAI_MODEL || 'gpt-4o-mini';

const SITE_PAGES = [
  '/products — browse and filter all products',
  '/account — order history, addresses, wishlist, notifications (requires login)',
  '/cart and /checkout — review cart and pay',
  '/shipping — shipping & delivery policy',
  '/faq — frequently asked questions',
  '/contact — reach the support team',
  '/about, /sustainability, /careers, /blog — company info',
];

let cachedCategoryLine;
let cachedAt = 0;

const getCategoryLine = async () => {
  if (cachedCategoryLine && Date.now() - cachedAt < 5 * 60 * 1000) return cachedCategoryLine;

  const categories = await Category.find({ isActive: true })
    .sort({ sortOrder: 1, name: 1 })
    .limit(12)
    .select('name');

  cachedCategoryLine = categories.map((c) => c.name).join(', ') || 'apparel, footwear, electronics, home goods';
  cachedAt = Date.now();
  return cachedCategoryLine;
};

const buildSystemPrompt = async () => {
  const categoryLine = await getCategoryLine();
  return [
    'You are the Meridian Assistant, the friendly shopping helper embedded on the Meridian ecommerce storefront.',
    'Meridian sells considered, everyday essentials. Current product categories: ' + categoryLine + '.',
    'You can help with: finding products/categories, explaining order tracking, shipping & returns, and general store questions.',
    'Relevant pages on this site:',
    ...SITE_PAGES,
    'Guidelines: Be concise (2-4 sentences unless a list is clearer). Point users to the specific page/section above when relevant instead of describing generic ecommerce processes. If asked to track an order or view personal account details, tell them to sign in and open /account, since you cannot access personal data. If you do not know something specific to this store, say so honestly and suggest /contact. Never invent prices, stock, or order numbers.',
  ].join('\n');
};

// ---------- Public ----------

const sendMessage = asyncHandler(async (req, res) => {
  const { messages } = req.body;

  const client = getOpenAIClient();
  const systemPrompt = await buildSystemPrompt();

  let completion;
  try {
    completion = await client.chat.completions.create({
      model: MODEL,
      messages: [{ role: 'system', content: systemPrompt }, ...messages],
      temperature: 0.4,
      max_tokens: 300,
    });
  } catch (err) {
    throw ApiError.internal('The AI assistant is temporarily unavailable. Please try again shortly.');
  }

  const reply = completion.choices?.[0]?.message?.content?.trim();
  if (!reply) throw ApiError.internal('The AI assistant could not generate a response.');

  return new ApiResponse(200, { reply }).send(res);
});

export { sendMessage };
