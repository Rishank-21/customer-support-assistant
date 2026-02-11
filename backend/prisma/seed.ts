import "dotenv/config"
import { PrismaClient } from "@prisma/client"
import { PrismaPg } from "@prisma/adapter-pg"
import { Pool } from "pg"

const connectionString = process.env.DATABASE_URL
if (!connectionString) {
  throw new Error("DATABASE_URL is not set")
}

const pool = new Pool({ connectionString })
const adapter = new PrismaPg(pool)
const prisma = new PrismaClient({ adapter })

async function main() {
  // Create sample conversation
  const conversation = await prisma.conversation.create({
    data: {},
  })

  // Messages
  await prisma.message.createMany({
    data: [
      {
        role: "user",
        content: "Where is my order?",
        conversationId: conversation.id,
      },
      {
        role: "assistant",
        content: "Let me check your order status.",
        conversationId: conversation.id,
      },
    ],
  })

  // Orders
  await prisma.order.create({
    data: {
      id: "ORD123",
      status: "Shipped",
    },
  })

  // Payments
  await prisma.payment.create({
    data: {
      id: "PAY123",
      status: "Refunded",
      amount: 500,
    },
  })

  // FAQs
  await prisma.faq.createMany({
    data: [
      {
        question: "How do I request a refund?",
        answer:
          "To request a refund, share your order ID and the reason for the refund. We will review and get back to you.",
        tags: ["refund", "billing", "payment"],
      },
      {
        question: "Where is my order?",
        answer:
          "Please provide your order ID (e.g., ORD123) so we can check the latest status and tracking.",
        tags: ["order", "tracking", "delivery"],
      },
      {
        question: "How do I update my billing details?",
        answer:
          "You can update billing details by sharing your account email and the new billing information.",
        tags: ["billing", "invoice", "payment"],
      },
      {
        question: "How do I cancel an order?",
        answer:
          "Share your order ID and we will check if it can be canceled.",
        tags: ["order", "cancel"],
      },
      {
        question: "My order is delayed",
        answer:
          "Sorry about the delay. Please share your order ID and we will check the latest status.",
        tags: ["order", "delay", "delivery"],
      },
    ],
  })
}

main()
  .then(() => {
    console.log("🌱 Database seeded successfully")
  })
  .catch((e) => {
    console.error(e)
  })
  .finally(async () => {
    await prisma.$disconnect()
    await pool.end()
  })
