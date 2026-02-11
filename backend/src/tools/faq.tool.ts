import { prisma } from "../lib/prisma"

const keywordMap: Record<string, string[]> = {
  refund: ["refund", "return", "chargeback"],
  order: ["order", "tracking", "delivery", "ship", "shipment"],
  billing: ["billing", "invoice", "payment", "charge"],
  cancel: ["cancel", "cancellation"],
  delay: ["delay", "late", "late delivery"],
}

function scoreMatch(input: string, tags: string[]) {
  const lower = input.toLowerCase()
  let score = 0
  for (const tag of tags) {
    if (lower.includes(tag.toLowerCase())) score += 2
  }
  for (const [key, keywords] of Object.entries(keywordMap)) {
    if (tags.includes(key)) {
      for (const word of keywords) {
        if (lower.includes(word)) score += 1
      }
    }
  }
  return score
}

export async function findBestFaq(input: string) {
  if (!("faq" in prisma)) {
    return null
  }

  const faqs = await prisma.faq.findMany()
  let best: { answer: string; question: string; score: number } | null = null

  for (const faq of faqs) {
    const score = scoreMatch(input, faq.tags)
    if (!best || score > best.score) {
      best = { answer: faq.answer, question: faq.question, score }
    }
  }

  if (!best || best.score < 2) return null
  return best
}
