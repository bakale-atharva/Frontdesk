import { createOpenAICompatible } from "@ai-sdk/openai-compatible";
import type {
  LanguageModelV4,
  LanguageModelV4CallOptions,
  LanguageModelV4StreamPart,
} from "@ai-sdk/provider";
import { createOpenRouter } from "@openrouter/ai-sdk-provider";
import { APICallError } from "ai";
import {
  MODEL_START_MS,
  NVIDIA_BASE_URL,
  NVIDIA_MODELS,
  OPENROUTER_MODELS,
} from "../lib/constants";

/** No model answered. `limited` when free quota is the only reason. */
export class NoModelError extends Error {
  constructor(readonly limited: boolean) {
    super(limited ? "Out of free model quota" : "No model answered");
    this.name = "NoModelError";
  }
}

/** The one gate to OpenRouter: an ID that could cost money never gets past. */
export function freeModel(id: string): string {
  if (!id.endsWith(":free")) {
    throw new Error(`Refusing "${id}": only free models may be used.`);
  }
  return id;
}

/** Free models only, and a price cap of zero in case one stops being free. */
function openRouterModel(apiKey: string): LanguageModelV4 {
  const [first, ...rest] = OPENROUTER_MODELS.map(freeModel);
  return createOpenRouter({ apiKey }).chat(first, {
    models: rest,
    provider: {
      max_price: { prompt: 0, completion: 0, request: 0 },
      require_parameters: true,
    },
    reasoning: { effort: "low", exclude: true },
  });
}

/** Every provider with a key. NVIDIA's developer key can't be billed. */
export function bookingModel(): LanguageModelV4 {
  const openRouterKey = process.env.OPENROUTER_API_KEY;
  const nvidiaKey = process.env.NVIDIA_API_KEY;
  const models: LanguageModelV4[] = [];
  if (openRouterKey) models.push(openRouterModel(openRouterKey));
  if (nvidiaKey) {
    const nvidia = createOpenAICompatible({
      name: "nvidia",
      baseURL: NVIDIA_BASE_URL,
      apiKey: nvidiaKey,
    });
    models.push(...NVIDIA_MODELS.map((id) => nvidia.chatModel(id)));
  }
  return firstToAnswer(models, MODEL_START_MS);
}

/**
 * One model made of several. It moves to the next when a model refuses, fails
 * or says nothing in time. Once words are on their way it stays with that
 * model, so a customer never sees two half answers.
 */
export function firstToAnswer(
  models: LanguageModelV4[],
  startMs: number,
): LanguageModelV4 {
  return {
    specificationVersion: "v4",
    provider: "frontdesk",
    modelId: "first-to-answer",
    supportedUrls: {},
    doGenerate: () => {
      throw new Error("The booking agent only streams.");
    },
    async doStream(options) {
      let limited = models.length > 0;
      for (const model of models) {
        try {
          return await startStream(model, options, startMs);
        } catch (error) {
          options.abortSignal?.throwIfAborted();
          const status = APICallError.isInstance(error)
            ? error.statusCode
            : undefined;
          limited &&= status === 429;
          // Never log the error itself: it carries the customer's messages.
          console.warn(
            `${model.provider} ${model.modelId} didn't answer (${status ?? (error instanceof Error ? error.name : "unknown")})`,
          );
        }
      }
      throw new NoModelError(limited);
    },
  };
}

/** Resolves once the model has said something, so a failure can still move on. */
async function startStream(
  model: LanguageModelV4,
  options: LanguageModelV4CallOptions,
  startMs: number,
) {
  const slow = new AbortController();
  const timer = setTimeout(
    () => slow.abort(new Error("The model took too long to start.")),
    startMs,
  );
  // Some streams ignore an abort, so stop waiting for them as well.
  const tooSlow = new Promise<never>((_, reject) => {
    slow.signal.addEventListener("abort", () => reject(slow.signal.reason));
  });
  try {
    const result = await Promise.race([
      model.doStream({
        ...options,
        abortSignal: options.abortSignal
          ? AbortSignal.any([options.abortSignal, slow.signal])
          : slow.signal,
      }),
      tooSlow,
    ]);
    const reader = result.stream.getReader();
    const opening: LanguageModelV4StreamPart[] = [];
    let started = false;
    let answeredBy = model.modelId;
    while (!started) {
      const { done, value } = await Promise.race([reader.read(), tooSlow]);
      if (done) throw new Error("The model said nothing.");
      if (value.type === "error") throw value.error;
      if (isReasoning(value)) continue;
      opening.push(value);
      if (value.type === "response-metadata" && value.modelId) {
        answeredBy = value.modelId;
      }
      started =
        value.type === "tool-call" ||
        value.type === "tool-input-start" ||
        (value.type === "text-delta" && value.delta.trim() !== "");
    }
    console.info(`${model.provider} ${answeredBy} answered`);
    return {
      ...result,
      stream: new ReadableStream<LanguageModelV4StreamPart>({
        async pull(controller) {
          const next = opening.shift();
          if (next) return controller.enqueue(next);
          for (;;) {
            const { done, value } = await reader.read();
            if (done) return controller.close();
            // A model's private thinking is never saved or shown.
            if (!isReasoning(value)) return controller.enqueue(value);
          }
        },
        cancel: (reason) => reader.cancel(reason),
      }),
    };
  } finally {
    clearTimeout(timer);
  }
}

function isReasoning(part: LanguageModelV4StreamPart): boolean {
  return (
    part.type === "reasoning-start" ||
    part.type === "reasoning-delta" ||
    part.type === "reasoning-end"
  );
}
