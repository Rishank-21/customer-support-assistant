import { prisma } from "../lib/prisma"

export async function getOrderDetails(orderId?: string) {
  return prisma.order.findFirst({
    where: orderId ? { id: orderId } : {},
  })
}
