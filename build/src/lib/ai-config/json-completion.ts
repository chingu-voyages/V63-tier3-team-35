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
 * Asks the model for one JSON object and checks it against `schema`.
 * Shared by everything that needs structured output from the AI service
 * (event analysis, promotional copy), so they fail in the same ways and
 * with the same wording.
 *
 * `label` names the caller in the server log, e.g. "Event analysis".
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

  // Imported here, not at the top: the OpenAI client throws as soon as it is
  // constructed without a key, which would break this module for everyone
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
        // JSON mode, not a JSON schema: the free Gemma endpoint accepts
        // `response_format` but not schema-enforced output, so the shape is
        // spelled out in the prompt and checked below
        response_format: { type: "json_object" },
        // @ts-expect-error `models` and `provider` are OpenRouter routing
        // extensions. Free models are often rate-limited upstream, so the
        // fallbacks are tried in order when the first choice is unavailable
        models: [ANALYSIS_MODEL, ...ANALYSIS_FALLBACK_MODELS],
        // Only route to providers that honour JSON mode
        provider: { require_parameters: true },
        // The fallback models think before they write, which took over 20
        // seconds and ran into the timeout below; at low effort the same
        // answer takes about 5. Not "none": some of them refuse to switch
        // reasoning off and answer 400
        reasoning: { effort: "low" },
      },
      // A good answer takes 10 to 20 seconds, but close to 30 when the first
      // model is down and OpenRouter has to work through the fallbacks. Two
      // attempts of 40 seconds stay inside the routes' 90 second limit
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
    // The SDK's timeout error carries no status, only its class
    const { APIConnectionTimeoutError } = await import("openai");
    // The class is also matched by name: under some loaders the SDK is
    // loaded twice, and `instanceof` then misses its own error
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
