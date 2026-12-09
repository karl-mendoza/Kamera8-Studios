// Vercel serverless function → POST /api/contact
import { handleContact } from '../server/handlers.js'

export function POST(request) {
  return handleContact(request, process.env)
}
