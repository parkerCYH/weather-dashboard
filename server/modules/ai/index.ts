import { createGateway } from "@ai-sdk/gateway";
import { createGoogleGenerativeAI } from "@ai-sdk/google";
import { generateText, type LanguageModel } from "ai";
import { env } from "../../shared/env";
import { buildWeatherSummaryPrompt, type WeatherSummaryInput } from "./weather-summary-prompt";

const DEFAULT_GATEWAY_MODEL = "google/gemini-2.5-flash";

export class AiUnavailable extends Error {}

function selectModel(): LanguageModel {
  const provider = env.AI_PROVIDER ?? "gateway";
  if (provider === "gateway") return createGateway()(env.AI_GATEWAY_MODEL ?? DEFAULT_GATEWAY_MODEL);
  if (provider !== "google") throw new AiUnavailable(`unknown AI_PROVIDER "${provider}"`);
  const apiKey = env.GOOGLE_GENERATIVE_AI_API_KEY;
  if (!apiKey || !env.AI_GOOGLE_MODEL) throw new AiUnavailable("google AI needs both an API key and a model");
  return createGoogleGenerativeAI({ apiKey })(env.AI_GOOGLE_MODEL);
}

export async function generateWeatherSummary(input: WeatherSummaryInput): Promise<string> {
  const model = selectModel();
  try {
    const { text } = await generateText({
      model,
      maxRetries: 0,
      messages: [{ role: "user", content: buildWeatherSummaryPrompt(input) }],
    });
    return text.trim();
  } catch (error) {
    throw new AiUnavailable("AI request failed", { cause: error });
  }
}
