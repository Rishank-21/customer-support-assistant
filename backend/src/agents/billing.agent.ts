import { getPaymentDetails } from "../tools/billing.tool"

type Message = {
  role: string
  content: string
}

export async function billingAgent(messages: Message[]) {
  const payment = await getPaymentDetails()

  if (!payment) {
    return {
      agent: "billing",
      reply: "I could not find any recent payment records.",
    }
  }

  return {
    agent: "billing",
    data: {
      paymentId: payment.id,
      status: payment.status,
      amount: payment.amount,
    },
  }
}
