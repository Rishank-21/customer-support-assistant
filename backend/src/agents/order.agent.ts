import { extractOrderId } from "./orderIdExtractor.agent"
import { getOrderDetails } from "../tools/order.tool"

type Message = {
  role: string
  content: string
}

export async function orderAgent(messages: Message[]) {
  // 1. Extract order ID using Gemini
  const orderId = await extractOrderId(messages)

  if (orderId === "NONE") {
    return {
      agent: "order",
      reply: "Could you please share your order ID?",
    }
  }

  // 2. Fetch order from DB
  const order = await getOrderDetails(orderId)

  if (!order) {
    return {
      agent: "order",
      reply: `I could not find an order with ID ${orderId}. Please check again.`,
    }
  }

  // 3. Return structured data (not final text)
  return {
    agent: "order",
    data: {
      orderId: order.id,
      status: order.status,
    },
  }
}
