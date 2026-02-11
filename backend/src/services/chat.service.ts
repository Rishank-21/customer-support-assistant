import { prisma } from "../lib/prisma"
import { geminiRouterAgent } from "../agents/geminiRouter.agent"
import { orderAgent } from "../agents/order.agent"
import { billingAgent } from "../agents/billing.agent"
import { supportAgent } from "../agents/support.agent"
import { generateReply } from "../agents/replyGenerator.agent"

type Message = {
  role: string
  content: string
}

type AgentResult =
  | { agent: string; data: Record<string, unknown> }
  | { agent: string; reply: string }

type AgentIntent = "order" | "billing" | "support"

export async function chatService(
  message: string,
  conversationId: string,
  forcedIntent?: AgentIntent
): Promise<{ agent: string; reply: string }> {
  // 1. Fetch conversation history
  const messages: Message[] = await prisma.message.findMany({
    where: { conversationId },
    orderBy: { id: "asc" },
    select: { role: true, content: true },
  })

  const conversationHistory: Message[] = [
    ...messages,
    { role: "user", content: message },
  ]

  // 2. Gemini intent routing
  const intent = forcedIntent ?? (await geminiRouterAgent(conversationHistory))

  let result: AgentResult

  // 3. Tool execution
  switch (intent) {
    case "order":
      result = await orderAgent(conversationHistory)
      break

    case "billing":
      result = await billingAgent(conversationHistory)
      break

    default:
      result = await supportAgent(conversationHistory, conversationId)
  }

  // 4. Gemini natural language response
  const lastUserMessage = message

  const finalReply =
    "data" in result
      ? await generateReply(intent, { ...result.data, lastUserMessage })
      : result.reply

  return {
    agent: intent,
    reply: finalReply,
  }
}
