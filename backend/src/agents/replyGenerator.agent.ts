import { generateGeminiText } from "../lib/gemini"
import { findBestFaq } from "../tools/faq.tool"
import { GEMINI_SYSTEM_PROMPT } from "../prompts/gemini.prompt"

function fallbackReply(intent: string, data: any): string {
  if (intent === "order") {
    const orderId = data?.orderId ?? "your order"
    const status = data?.status ?? "being processed"
    const lastUserMessage = String(data?.lastUserMessage ?? "").toLowerCase()
    if (lastUserMessage.includes("cancel")) {
      if (String(status).toLowerCase().includes("shipped")) {
        return `Order ${orderId} is already shipped, so it cannot be canceled. I can help with a return or refund.`
      }
      return `I can help cancel order ${orderId}. Please confirm you want to cancel it.`
    }
    if (lastUserMessage.includes("delay") || lastUserMessage.includes("late")) {
      return `Order ${orderId} is currently ${status}. If it is delayed, I can check the latest tracking update for you.`
    }
    if (lastUserMessage.includes("track")) {
      return `Order ${orderId} is currently ${status}. I can help with tracking if you want.`
    }
    return `Order ${orderId} is currently ${status}. Let me know if you need anything else.`
  }

  if (intent === "billing") {
    const paymentId = data?.paymentId ?? "your payment"
    const status = data?.status ?? "processing"
    const amount = typeof data?.amount === "number" ? ` for $${data.amount}` : ""
    const lastUserMessage = String(data?.lastUserMessage ?? "").toLowerCase()
    if (lastUserMessage.includes("invoice") || lastUserMessage.includes("receipt")) {
      return `I can provide an invoice. Please share your payment ID or order ID to generate it.`
    }
    if (lastUserMessage.includes("refund")) {
      return `Refund status: ${paymentId} is ${status}${amount}. If you expected a different outcome, I can help.`
    }
    if (lastUserMessage.includes("status") || lastUserMessage.includes("payment")) {
      return `Payment status: ${paymentId} is ${status}${amount}.`
    }
    return `Billing update: ${paymentId} is ${status}${amount}. If this looks incorrect, I can help.`
  }

  const lastUserMessage = String(data?.lastUserMessage ?? "your question")
  const normalized = lastUserMessage.toLowerCase()

  if (normalized.includes("refund")) {
    return "I can help with refunds. Please share your order ID and reason for the refund."
  }
  if (normalized.includes("cancel")) {
    return "To cancel an order, please share your order ID and I will check the status."
  }
  if (normalized.includes("delay") || normalized.includes("late")) {
    return "Sorry about the delay. Please share your order ID so I can check the latest status."
  }
  if (normalized.includes("address")) {
    return "I can help update your address. Please share your order ID and the new address."
  }
  if (normalized.includes("invoice") || normalized.includes("receipt")) {
    return "I can help with invoices. Please share your payment ID or order ID."
  }

  return `I am here to help. You last said: "${lastUserMessage}". Tell me more so I can assist.`
}

function isQuotaError(error: unknown): boolean {
  if (!error || typeof error !== "object") return false
  const err = error as { status?: number; message?: string }
  if (err.status === 429) return true
  if (typeof err.message !== "string") return false
  return /quota|rate/i.test(err.message)
}

export async function generateReply(
  intent: string,
  data: any
) {
  const prompt = `
${GEMINI_SYSTEM_PROMPT}

Intent: ${intent}
Data: ${JSON.stringify(data)}

Write a friendly, clear response for the user.
Do NOT mention internal systems.
`

  try {
    const text = await generateGeminiText(prompt)
    return text.trim()
  } catch (error) {
    if (isQuotaError(error)) {
      const faq = await findBestFaq(String(data?.lastUserMessage ?? ""))
      if (faq) {
        return faq.answer
      }
      return fallbackReply(intent, data)
    }
    throw error
  }
}
