import { createFileRoute } from "@tanstack/react-router"
import { env } from "cloudflare:workers"
import { z } from "zod"

/**
 * API route at `/api/moondream`.
 *
 * Stateless proxy over the Workers AI binding for
 * `@cf/moondream/moondream3.1-9B-A2B`. The client sends the image as a
 * base64 data URI (see `src/lib/image.ts`) plus which Moondream skill to
 * run - nothing is persisted anywhere.
 *
 * `cloudflare:workers` env is only available server-side. This file only
 * defines `server.handlers`, so it never runs in the browser.
 */

const MODEL = "@cf/moondream/moondream3.1-9B-A2B"

const bodySchema = z.object({
  task: z.enum(["query", "caption", "point", "detect"]).default("query"),
  image: z.string().min(1, "An image is required"),
  question: z.string().max(2000).optional(),
  caption_length: z.enum(["short", "normal", "long"]).default("normal"),
  target: z.string().max(200).optional(),
  reasoning: z.boolean().default(true),
})

export const Route = createFileRoute("/api/moondream")({
  server: {
    handlers: {
      POST: async ({ request }) => {
        let body: unknown
        try {
          body = await request.json()
        } catch {
          return Response.json({ error: "Invalid JSON" }, { status: 400 })
        }

        const parsed = bodySchema.safeParse(body)
        if (!parsed.success) {
          return Response.json(
            { error: "Validation failed", issues: parsed.error.issues },
            { status: 400 },
          )
        }

        const { task, image, question, caption_length, target, reasoning } =
          parsed.data

        const input = {
          task,
          image,
          ...(task === "query" && {
            question: question || "What's in this image?",
            reasoning,
          }),
          ...(task === "caption" && { caption_length }),
          ...((task === "point" || task === "detect") && {
            target: target || "person",
          }),
          max_tokens: 512,
          stream: false,
        }

        const startedAt = Date.now()
        try {
          // The AI binding wraps the model's own output shape (answer,
          // caption, points, objects, reasoning, metrics, ...) inside a
          // `result` key, alongside a top-level `usage` object.
          const response = (await env.AI.run(MODEL, input)) as {
            result: Record<string, unknown>
          }
          const serverMs = Date.now() - startedAt

          return Response.json({
            result: response.result,
            timing: { serverMs },
          })
        } catch (err) {
          const serverMs = Date.now() - startedAt
          return Response.json(
            {
              error: err instanceof Error ? err.message : "Inference failed",
              timing: { serverMs },
            },
            { status: 502 },
          )
        }
      },
    },
  },
})
