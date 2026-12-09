// Vercel serverless function → GET /api/instagram
import { handleInstagram } from '../server/handlers.js'

export function GET(request) {
  return handleInstagram(request, process.env)
}
