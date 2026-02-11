import { generateGeminiText } from "../lib/gemini"
import { routerAgent } from "./router.agent"

type Message = {
  role: string
  content: string
}

export async function geminiRouterAgent(messages: Message[]) {
  const prompt = `
You are a router agent.

Classify the user's intent into ONE of these values:
- order
- billing
- support

Conversation:
${messages.map(m => `${m.role}: ${m.content}`).join("\n")}

Respond with only one word.
`

  try {
    const text = await generateGeminiText(prompt)
    const intent = text.trim().toLowerCase()
    if (intent === "order" || intent === "billing" || intent === "support") {
      return intent
    }
    return "support"
  } catch (error) {
    return routerAgent(messages)
  }
}
