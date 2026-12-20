import type { z } from "zod";

/** A failure the organizer can be told about, with the HTTP status to use */
export class AiServiceError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

/**
 * Asks the model for one JSON object and validates it against `schema`.
 * Shared by event analysis and promotional copy. `label` names the caller in
 * the server log.
 */
export async function requestJson<T>({
  system,
  user,
  schema,
  label,
}: {
  system: string;
  user: string;
  schema: z.ZodType<T>;
  label: string;
}): Promise<{ data: T; model: string }> {
  if (!process.env.OPENROUTER_API_KEY)
    throw new AiServiceError("The AI service is not set up yet.", 503);

  // Imported lazily: the OpenAI client throws when constructed without a key
  const { chatClient, ANALYSIS_MODEL, ANALYSIS_FALLBACK_MODELS } = await import(
    "@/lib/ai-config/openrouter"
  );

  let content: string | null | undefined;
  let model = ANALYSIS_MODEL;
  try {
    const completion = await chatClient.chat.completions.create(
      {
        model: ANALYSIS_MODEL,
        messages: [
          { role: "system", content: system },
          { role: "user", content: user },
        ],
        // JSON mode, not a JSON schema: the free models do not enforce
        // schemas, so the shape is in the prompt and checked below
        response_format: { type: "json_object" },
        // @ts-expect-error OpenRouter extensions; fallbacks cover rate limits
        models: [ANALYSIS_MODEL, ...ANALYSIS_FALLBACK_MODELS],
        // Only route to providers that honour JSON mode
        provider: { require_parameters: true },
        // Low effort: the fallback models otherwise think for 20+ seconds and
        // hit the timeout. Not "none", which some of them reject with a 400.
        reasoning: { effort: "low" },
      },
      // Two 40-second attempts fit inside the routes' 90-second limit
      { timeout: 40_000, maxRetries: 1 },
    );
    content = completion.choices[0]?.message?.content;
    // The model that actually answered, which may be a fallback
    model = completion.model || ANALYSIS_MODEL;
  } catch (error) {
    console.error(`${label} request failed`, error);
    const status = (error as { status?: number } | null)?.status;
    if (status === 429)
      throw new AiServiceError(
        "The AI service is busy or has reached its daily limit. Try again later.",
        429,
      );
    // Also matched by name: `instanceof` fails when the SDK is loaded twice
    const { APIConnectionTimeoutError } = await import("openai");
    // JSON mode guarantees valid JSON, not the right keys
    if (
      error instanceof APIConnectionTimeoutError ||
      (error as Error | null)?.constructor?.name === "APIConnectionTimeoutError"
    )
      throw new AiServiceError(
        "The AI service took too long to answer. Try again in a moment.",
        504,
      );
    throw new AiServiceError(
      "The AI service could not be reached. Try again in a moment.",
      502,
    );
  }

  // JSON mode promises valid JSON, not the right keys: take the outermost
  // object and check it before trusting it
  const json = content?.slice(content.indexOf("{"), content.lastIndexOf("}") + 1);
  let parsed: T | null = null;
  try {
    const result = schema.safeParse(JSON.parse(json || ""));
    if (result.success) parsed = result.data;
  } catch {
    // Not JSON at all: handled below with the same message
  }
  if (parsed === null) {
    console.error(`${label} came back in an unexpected shape`, content);
    throw new AiServiceError(
      "The AI service returned an answer we couldn't read. Try again.",
      502,
    );
  }

  return { data: parsed, model };
}
