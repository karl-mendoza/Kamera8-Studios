// Vercel serverless function → GET and POST /api/presence
import { handlePresence } from '../server/handlers.js'

export function GET(request) {
  return handlePresence(request, process.env)
}

export function POST(request) {
  return handlePresence(request, process.env)
}
