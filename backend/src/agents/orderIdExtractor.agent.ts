import { generateGeminiText } from "../lib/gemini"

type Message = {
  role: string
  content: string
}

export async function extractOrderId(messages: Message[]) {
  const prompt = `
Extract the order ID from the conversation below.
If no order ID is mentioned, respond with "NONE".

Conversation:
${messages.map(m => `${m.role}: ${m.content}`).join("\n")}

Order ID format example: ORD123

Respond with ONLY the order ID or NONE.
`

  try {
    const text = await generateGeminiText(prompt)
    return text.trim()
  } catch (error) {
    const fallback = messages
      .map((m) => m.content)
      .join(" ")
      .match(/ORD\d+/i)
    return fallback ? fallback[0].toUpperCase() : "NONE"
  }
}
