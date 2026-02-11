import { prisma } from "../lib/prisma"

export async function getPaymentDetails(paymentId?: string) {
  return prisma.payment.findFirst({
    where: paymentId ? { id: paymentId } : {},
  })
}
