/** Client-side types + fetch helper for `/api/moondream`. */

export type MoondreamTask = "query" | "caption" | "point" | "detect"

export type MoondreamPoint = { x: number; y: number }

export type MoondreamObject = {
  x_min: number
  y_min: number
  x_max: number
  y_max: number
}

export type MoondreamMetrics = {
  input_tokens: number
  output_tokens: number
  prefill_time_ms: number
  decode_time_ms: number
  ttft_ms: number
}

export type MoondreamResult = {
  finish_reason: string
  metrics: MoondreamMetrics
  answer?: string | null
  caption?: string | null
  points?: MoondreamPoint[] | null
  objects?: MoondreamObject[] | null
  reasoning?: { text: string } | null
}

export type MoondreamRequest = {
  task: MoondreamTask
  image: string
  question?: string
  caption_length?: "short" | "normal" | "long"
  target?: string
  reasoning?: boolean
}

export type MoondreamResponse = {
  result: MoondreamResult
  timing: { serverMs: number }
}

export async function runMoondream(
  input: MoondreamRequest,
): Promise<MoondreamResponse & { clientMs: number }> {
  const startedAt = performance.now()

  const res = await fetch("/api/moondream", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(input),
  })

  const clientMs = Math.round(performance.now() - startedAt)
  const body = (await res.json()) as MoondreamResponse & { error?: string }

  if (!res.ok) {
    throw new Error(body.error ?? `Request failed: ${res.status}`)
  }

  return { ...body, clientMs }
}

/** Published median end-to-end latency per task, for the "how fast" comparison. */
export const PUBLISHED_P50_MS: Record<MoondreamTask, number> = {
  query: 770,
  caption: 480,
  point: 145,
  detect: 160,
}
