// Turns a student's draft into structured feedback.
//
// FEEDBACK_MODE=mock   -> returns fixed sample feedback (no API calls, no cost)
// FEEDBACK_MODE=claude -> asks Claude, using the prompt in prompts/
import Anthropic from "@anthropic-ai/sdk";
import { z } from "zod";
import { config } from "../config.js";
import { PROMPT_VERSION, SYSTEM_PROMPT, buildUserMessage } from "../prompts/writing-feedback.v1.js";

const MODEL = "claude-opus-5-5";

// The shape every piece of feedback must have, in mock and real mode alike.
const score = z.number().int().min(1).max(5);
export const feedbackSchema = z.object({
  summary: z.string(),
  strengths: z.array(z.string()),
  suggestions: z.array(
    z.object({
      area: z.enum(["thesis", "evidence", "organization", "clarity"]),
      quote: z.string(),
      comment: z.string(),
    }),
  ),
  scores: z.object({ thesis: score, evidence: score, organization: score, clarity: score }),
});

// The same shape as JSON Schema, which the Claude API uses to constrain its answer.
const scoreJson = { type: "integer", minimum: 1, maximum: 5 };
const feedbackJsonSchema = {
  type: "object",
  additionalProperties: false,
  required: ["summary", "strengths", "suggestions", "scores"],
  properties: {
    summary: { type: "string", description: "Two or three sentences on the draft overall." },
    strengths: { type: "array", items: { type: "string" } },
    suggestions: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["area", "quote", "comment"],
        properties: {
          area: { type: "string", enum: ["thesis", "evidence", "organization", "clarity"] },
          quote: { type: "string", description: "A short phrase from the draft, or empty." },
          comment: { type: "string" },
        },
      },
    },
    scores: {
      type: "object",
      additionalProperties: false,
      required: ["thesis", "evidence", "organization", "clarity"],
      properties: { thesis: scoreJson, evidence: scoreJson, organization: scoreJson, clarity: scoreJson },
    },
  },
};

export class FeedbackUnavailableError extends Error {}

/**
 * @returns {Promise<{ result: z.infer<typeof feedbackSchema>, model: string, promptVersion: string }>}
 */
export async function generateFeedback({ title, body }) {
  if (config.feedbackMode === "mock") {
    return { result: mockFeedback(body), model: "mock", promptVersion: PROMPT_VERSION };
  }
  return askClaude({ title, body });
}

let client; // created on first use, so mock mode needs no credentials

async function askClaude({ title, body }) {
  // Reads ANTHROPIC_API_KEY, or the profile saved by `ant auth login`.
  client ??= new Anthropic();

  const response = await client.beta.messages.create({
    model: MODEL,
    max_tokens: 16000,
    system: SYSTEM_PROMPT,
    messages: [{ role: "user", content: buildUserMessage({ title, body }) }],
    output_config: {
      effort: "medium",
      format: { type: "json_schema", schema: feedbackJsonSchema },
    },
    // If a safety check declines the request, the API retries it on a
    // recommended fallback model instead of returning nothing.
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",
  });

  if (response.stop_reason === "refusal") {
    throw new FeedbackUnavailableError("Feedback could not be generated for this draft.");
  }

  const text = response.content
    .filter((block) => block.type === "text")
    .map((block) => block.text)
    .join("");
  const parsed = feedbackSchema.safeParse(JSON.parse(text));
  if (!parsed.success) {
    throw new FeedbackUnavailableError("The feedback came back in an unexpected format.");
  }

  return { result: parsed.data, model: response.model, promptVersion: PROMPT_VERSION };
}

function mockFeedback(body) {
  const firstWords = body.split(/\s+/).slice(0, 6).join(" ");
  return {
    summary: "This is sample feedback from mock mode. Set FEEDBACK_MODE=claude for real feedback.",
    strengths: ["You picked a clear topic.", "The draft is a good length for a first pass."],
    suggestions: [
      {
        area: "thesis",
        quote: firstWords,
        comment: "State your main claim in the first paragraph so readers know where you are going.",
      },
      {
        area: "evidence",
        quote: "",
        comment: "Add one specific example or source to support your strongest point.",
      },
    ],
    scores: { thesis: 3, evidence: 2, organization: 3, clarity: 4 },
  };
}
