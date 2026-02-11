import { GoogleGenerativeAI } from "@google/generative-ai"

const apiKey = process.env.GEMINI_API_KEY
if (!apiKey) {
  throw new Error("GEMINI_API_KEY is not set")
}

const genAI = new GoogleGenerativeAI(apiKey)

const defaultModels = [
  "gemini-2.5-flash",
  "gemini-2.5-flash-lite",
  "gemini-2.0-flash",
  "gemini-2.0-flash-lite",
]

function getModelFallbacks(): string[] {
  const primary = process.env.GEMINI_MODEL
  const fallbacks = process.env.GEMINI_MODEL_FALLBACKS
    ?.split(",")
    .map((m) => m.trim())
    .filter(Boolean)

  return [primary, ...(fallbacks ?? []), ...defaultModels].filter(
    (value, index, array) => Boolean(value) && array.indexOf(value) === index
  ) as string[]
}

function isModelNotFoundError(error: unknown): boolean {
  if (!error || typeof error !== "object") return false
  const err = error as { status?: number; message?: string }
  if (err.status === 404) return true
  if (typeof err.message !== "string") return false
  return /not found|not supported/i.test(err.message)
}

export async function generateGeminiText(prompt: string): Promise<string> {
  const models = getModelFallbacks()
  let lastError: unknown

  for (const modelName of models) {
    try {
      const model = genAI.getGenerativeModel({ model: modelName })
      const result = await model.generateContent(prompt)
      return result.response.text()
    } catch (error) {
      lastError = error
      if (isModelNotFoundError(error)) {
        continue
      }
      throw error
    }
  }

  throw lastError
}
