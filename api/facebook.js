// Vercel serverless function → GET /api/facebook
import { handleFacebook } from '../server/handlers.js'

export function GET(request) {
  return handleFacebook(request, process.env)
}
