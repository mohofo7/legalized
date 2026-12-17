// Vercel function for / and /report (see vercel.json rewrites). Logic lives in src/handler.ts.
import { page } from '../dist/handler.js';

export const GET = page;
