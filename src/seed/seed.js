/* eslint-disable no-console */
import 'dotenv/config';
import mongoose from 'mongoose';
import connectDB from '../config/db.js';

import User from '../models/User.js';
import Category from '../models/Category.js';
import Brand from '../models/Brand.js';
import Product from '../models/Product.js';
import Coupon from '../models/Coupon.js';
import Review from '../models/Review.js';
import JobPosting from '../models/JobPosting.js';
import { toSlug } from '../utils/slugify.js';

const CATEGORY_SEED = [
  { name: 'Men', description: "Men's fashion and accessories" },
  { name: 'Women', description: "Women's fashion and accessories" },
  { name: 'Kids', description: "Kids' clothing and accessories" },
  { name: 'Electronics', description: 'Gadgets, devices and accessories' },
  { name: 'Home & Living', description: 'Furniture and home decor' },
  { name: 'Footwear', description: 'Shoes and sneakers for everyone' },
];

const BRAND_SEED = ['Nova', 'Urban Edge', 'Zenith', 'Lumen', 'Northline'];

const REVIEWER_SEED = ['Ananya Rao', 'Rahul Mehta', 'Priya Singh', 'Karan Verma', 'Sophia Lee', 'Arjun Nair'];

const REVIEW_COMMENTS = [
  { rating: 5, title: 'Exceeded expectations', comment: 'The quality feels premium and it fits exactly as described. Shipping was fast too.' },
  { rating: 5, title: 'Will buy again', comment: "This is now my go-to. Great material, true to size, and looks even better in person." },
  { rating: 4, title: 'Really happy with this', comment: 'Solid build and comfortable for everyday use. Only wish it came in more colors.' },
  { rating: 5, title: 'Worth every rupee', comment: 'Was skeptical ordering online but this completely won me over. Highly recommend.' },
  { rating: 4, title: 'Great value', comment: 'Good quality for the price. Delivery was quick and packaging was neat.' },
  { rating: 5, title: 'Love it', comment: "Perfect fit, great finish, and it's held up well after a few washes." },
];

const PRODUCT_ADJECTIVES = ['Classic', 'Premium', 'Essential', 'Modern', 'Signature', 'Everyday'];
const PRODUCT_NOUNS = {
  Men: ['Cotton T-Shirt', 'Denim Jacket', 'Slim Fit Chinos', 'Leather Belt', 'Bomber Jacket'],
  Women: ['Wrap Dress', 'Silk Blouse', 'High-Waist Jeans', 'Cardigan', 'Maxi Skirt'],
  Kids: ['Graphic T-Shirt', 'Denim Dungaree', 'Hooded Sweatshirt', 'Jogger Pants', 'Printed Frock'],
  Electronics: ['Wireless Earbuds', 'Smart Watch', 'Bluetooth Speaker', 'Power Bank', 'Laptop Stand'],
  'Home & Living': ['Ceramic Vase', 'Throw Blanket', 'Table Lamp', 'Wall Clock', 'Storage Basket'],
  Footwear: ['Running Sneakers', 'Canvas Shoes', 'Leather Loafers', 'Ankle Boots', 'Sports Sandals'],
};

const JOB_SEED = [
  {
    title: 'Senior Product Designer',
    department: 'Design',
    location: 'Remote',
    type: 'full-time',
    description:
      'Own the end-to-end design of new product lines, from initial sketches through to production-ready specs. You will work closely with sourcing and merchandising to make sure every piece looks as good in hand as it does on screen.',
    requirements: ['5+ years in product or fashion design', 'A portfolio showing shipped physical products', 'Comfortable giving and receiving direct feedback'],
  },
  {
    title: 'Sourcing Manager',
    department: 'Design',
    location: 'Remote',
    type: 'full-time',
    description:
      'Build and maintain relationships with mills and tanneries, negotiate terms, and audit new suppliers against our durability and ethics standards.',
    requirements: ['Experience sourcing textiles or leather at scale', 'Willingness to travel for supplier visits', 'Strong negotiation skills'],
  },
  {
    title: 'Supply Chain Associate',
    department: 'Operations',
    location: 'Remote',
    type: 'full-time',
    description:
      'Coordinate production runs across our manufacturing partners, track inventory levels, and help us make close to what we expect to sell.',
    requirements: ['2+ years in supply chain or logistics', 'Comfortable with spreadsheets and forecasting', 'Detail-oriented and proactive communicator'],
  },
  {
    title: 'Fulfillment Coordinator',
    department: 'Operations',
    location: 'Remote',
    type: 'full-time',
    description:
      'Keep orders moving from warehouse to doorstep — coordinating with our 3PL partners, resolving shipping exceptions, and improving delivery times.',
    requirements: ['Experience with order fulfillment or 3PL coordination', 'Comfortable troubleshooting shipping exceptions', 'Clear written communication'],
  },
  {
    title: 'Customer Experience Lead',
    department: 'Support',
    location: 'Remote',
    type: 'full-time',
    description:
      'Lead our small support team, set the tone for how we talk to customers, and turn recurring questions into product and policy improvements.',
    requirements: ['3+ years in customer support, ideally in retail or ecommerce', 'Experience mentoring or leading a small team', 'Excellent written communication'],
  },
];

const randomFrom = (arr) => arr[Math.floor(Math.random() * arr.length)];
const randomPrice = (min, max) => Math.round((Math.random() * (max - min) + min) / 10) * 10;

const seed = async () => {
  await connectDB();
  console.log('Connected. Seeding database...');

  await Promise.all([
    User.deleteMany({}),
    Category.deleteMany({}),
    Brand.deleteMany({}),
    Product.deleteMany({}),
    Coupon.deleteMany({}),
    Review.deleteMany({}),
    JobPosting.deleteMany({}),
  ]);

  // Admin user
  await User.create({
    name: 'Store Admin',
    email: process.env.ADMIN_EMAIL || 'admin@store.com',
    password: process.env.ADMIN_PASSWORD || 'Admin@12345',
    role: 'admin',
    isEmailVerified: true,
  });

  // Demo customer
  await User.create({
    name: 'Demo Customer',
    email: 'customer@store.com',
    password: 'Customer@123',
    role: 'customer',
    isEmailVerified: true,
  });

  // Reviewer accounts used to seed testimonials (User.create runs the password-hashing hook;
  // insertMany would skip it and store plaintext passwords).
  const reviewers = await User.create(
    REVIEWER_SEED.map((name) => ({
      name,
      email: `${toSlug(name)}@example.com`,
      password: 'Customer@123',
      role: 'customer',
      isEmailVerified: true,
    }))
  );

  const categories = await Category.insertMany(
    CATEGORY_SEED.map((c) => ({ ...c, slug: toSlug(c.name) }))
  );

  const brands = await Brand.insertMany(
    BRAND_SEED.map((name) => ({ name, slug: toSlug(name), description: `${name} — quality you can trust.` }))
  );

  const products = [];
  for (const category of categories) {
    const nouns = PRODUCT_NOUNS[category.name] || ['Product'];
    for (const noun of nouns) {
      const name = `${randomFrom(PRODUCT_ADJECTIVES)} ${noun}`;
      const price = randomPrice(499, 4999);
      const hasDiscount = Math.random() > 0.5;
      products.push({
        name,
        slug: `${toSlug(name)}-${Math.random().toString(36).slice(2, 6)}`,
        description: `${name} crafted with premium materials for everyday comfort and durability. A great addition to your ${category.name.toLowerCase()} collection.`,
        shortDescription: `${name} — comfortable, durable, and stylish.`,
        brand: randomFrom(brands)._id,
        category: category._id,
        categoryType: 'Category',
        price,
        compareAtPrice: hasDiscount ? Math.round(price * 1.3) : undefined,
        images: [
          {
            url: 'https://images.unsplash.com/photo-1523275335684-37898b6baf30',
            publicId: 'seed-placeholder',
            isPrimary: true,
          },
        ],
        stock: Math.floor(Math.random() * 100) + 5,
        ratingsAverage: Math.round((Math.random() * 2 + 3) * 10) / 10,
        ratingsCount: Math.floor(Math.random() * 200),
        totalSold: Math.floor(Math.random() * 500),
        isFeatured: Math.random() > 0.7,
        tags: [category.name.toLowerCase(), noun.toLowerCase()],
      });
    }
  }

  const insertedProducts = await Product.insertMany(products);

  const reviewProducts = [...insertedProducts].sort(() => Math.random() - 0.5).slice(0, REVIEW_COMMENTS.length);
  await Review.insertMany(
    reviewProducts.map((product, i) => ({
      product: product._id,
      user: reviewers[i % reviewers.length]._id,
      rating: REVIEW_COMMENTS[i].rating,
      title: REVIEW_COMMENTS[i].title,
      comment: REVIEW_COMMENTS[i].comment,
      isVerifiedPurchase: true,
      status: 'approved',
      helpfulVotes: Math.floor(Math.random() * 40),
    }))
  );

  await Coupon.create([
    {
      code: 'WELCOME10',
      description: '10% off your first order',
      discountType: 'percentage',
      discountValue: 10,
      maxDiscountAmount: 500,
      minOrderAmount: 500,
      usageLimitPerUser: 1,
      validUntil: new Date(Date.now() + 90 * 24 * 60 * 60 * 1000),
    },
    {
      code: 'FLAT200',
      description: 'Flat ₹200 off on orders above ₹1500',
      discountType: 'fixed',
      discountValue: 200,
      minOrderAmount: 1500,
      usageLimitPerUser: 3,
      validUntil: new Date(Date.now() + 60 * 24 * 60 * 60 * 1000),
    },
  ]);

  const jobs = await JobPosting.insertMany(
    JOB_SEED.map((job) => ({ ...job, slug: toSlug(job.title) }))
  );

  console.log(
    `Seeded ${categories.length} categories, ${brands.length} brands, ${products.length} products, ${reviewProducts.length} reviews, ${jobs.length} job postings.`
  );
  console.log('Admin login:', process.env.ADMIN_EMAIL || 'admin@store.com', '/', process.env.ADMIN_PASSWORD || 'Admin@12345');
  console.log('Demo customer login: customer@store.com / Customer@123');

  await mongoose.connection.close();
  process.exit(0);
};

seed().catch((err) => {
  console.error('Seeding failed:', err);
  process.exit(1);
});
