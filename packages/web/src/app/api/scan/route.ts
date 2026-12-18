import { api } from '@/lib/scan';

export const maxDuration = 60;

/** GET /api/scan?url=… : the raw report as JSON (for the extension, MCP server and CI). */
export const GET = api;
