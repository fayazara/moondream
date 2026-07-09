import { useRef, useState } from "react"
import { Badge } from "@cloudflare/kumo/components/badge"
import { Button } from "@cloudflare/kumo/components/button"
import { Input } from "@cloudflare/kumo/components/input"
import { LayerCard } from "@cloudflare/kumo/components/layer-card"
import { Select } from "@cloudflare/kumo/components/select"
import { Switch } from "@cloudflare/kumo/components/switch"
import { Tabs } from "@cloudflare/kumo/components/tabs"
import { Text } from "@cloudflare/kumo/components/text"
import { fileToImage, urlToImage } from "@/lib/image"
import {
  type MoondreamResponse,
  type MoondreamTask,
  PUBLISHED_P50_MS,
  runMoondream,
} from "@/lib/moondream"

type Sample = {
  id: string
  label: string
  src: string
  question: string
  target: string
}

const SAMPLES: Sample[] = [
  {
    id: "salad",
    label: "Salad bowl",
    src: "/samples/salad.jpg",
    question: "What ingredients are in this bowl?",
    target: "cherry tomato",
  },
  {
    id: "skyline",
    label: "City skyline",
    src: "/samples/skyline.jpg",
    question: "What city do you think this is, and why?",
    target: "skyscraper",
  },
  {
    id: "puppy",
    label: "Puppy",
    src: "/samples/puppy.jpg",
    question: "What breed is this dog?",
    target: "dog",
  },
  {
    id: "coffee",
    label: "Coffee",
    src: "/samples/coffee.jpg",
    question: "How many cups of coffee are there?",
    target: "hand",
  },
]

const TASK_TABS = [
  { value: "query", label: "Query" },
  { value: "caption", label: "Caption" },
  { value: "point", label: "Point" },
  { value: "detect", label: "Detect" },
]

/** Normalize a coordinate to a 0-1 fraction, in case the model ever
 * returns absolute pixel values instead of normalized ones. */
function toFraction(value: number, dimension: number) {
  if (value >= 0 && value <= 1) return value
  return dimension > 0 ? value / dimension : value
}

export function MoondreamDemo() {
  const fileInputRef = useRef<HTMLInputElement>(null)

  const [imageDataUrl, setImageDataUrl] = useState<string | null>(null)
  const [naturalSize, setNaturalSize] = useState({ width: 0, height: 0 })
  const [isDragging, setIsDragging] = useState(false)
  const [isImageLoading, setIsImageLoading] = useState(false)

  const [task, setTask] = useState<MoondreamTask>("query")
  const [question, setQuestion] = useState("")
  const [captionLength, setCaptionLength] = useState<
    "short" | "normal" | "long"
  >("normal")
  const [target, setTarget] = useState("")
  const [reasoning, setReasoning] = useState(true)

  const [isRunning, setIsRunning] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [response, setResponse] = useState<
    (MoondreamResponse & { clientMs: number }) | null
  >(null)

  async function loadImage(loader: () => Promise<{ dataUrl: string }>) {
    setIsImageLoading(true)
    setError(null)
    setResponse(null)
    try {
      const { dataUrl } = await loader()
      setImageDataUrl(dataUrl)
    } catch {
      setError("Couldn't load that image. Try a different file.")
    } finally {
      setIsImageLoading(false)
    }
  }

  function onSelectFile(file: File | undefined) {
    if (!file) return
    void loadImage(() => fileToImage(file))
  }

  function onPickSample(sample: Sample) {
    setQuestion(sample.question)
    setTarget(sample.target)
    void loadImage(() => urlToImage(sample.src))
  }

  async function onRun() {
    if (!imageDataUrl) return
    setIsRunning(true)
    setError(null)
    try {
      const res = await runMoondream({
        task,
        image: imageDataUrl,
        question,
        caption_length: captionLength,
        target,
        reasoning,
      })
      setResponse(res)
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong")
    } finally {
      setIsRunning(false)
    }
  }

  const points = response?.result.points ?? null
  const objects = response?.result.objects ?? null

  return (
    <div className="mx-auto flex max-w-5xl flex-col gap-8 p-6 sm:p-10">
      <header className="flex flex-col gap-3">
        <div className="flex items-center gap-2">
          <Badge variant="beta">Workers AI</Badge>
          <Badge variant="secondary">9B MoE · 2B active params</Badge>
        </div>
        <Text variant="heading1" as="h1">
          Moondream 3.1
        </Text>
        <div className="max-w-2xl">
          <Text variant="secondary">
            A fast vision-language model running on Cloudflare's global network.
            Ask a question, generate a caption, point at something, or detect
            objects - every response shows exactly how long inference took.
          </Text>
        </div>
      </header>

      <div className="grid gap-6 md:grid-cols-2">
        {/* Image */}
        <LayerCard className="flex flex-col gap-3 p-4">
          <div
            onClick={() => fileInputRef.current?.click()}
            onDragOver={(e) => {
              e.preventDefault()
              setIsDragging(true)
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={(e) => {
              e.preventDefault()
              setIsDragging(false)
              onSelectFile(e.dataTransfer.files[0])
            }}
            className={`relative flex min-h-64 w-full cursor-pointer items-center justify-center overflow-hidden rounded-lg transition-colors ${
              isDragging
                ? "border-kumo-focus bg-kumo-tint"
                : "border-kumo-line hover:border-kumo-focus"
            }`}
          >
            {imageDataUrl ? (
              <div className="relative w-full">
                <img
                  src={imageDataUrl}
                  alt="Selected"
                  className="block w-full rounded-lg"
                  onLoad={(e) =>
                    setNaturalSize({
                      width: e.currentTarget.naturalWidth,
                      height: e.currentTarget.naturalHeight,
                    })
                  }
                />
                {points?.map((p, i) => (
                  <div
                    key={i}
                    className="absolute size-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white bg-red-500 shadow"
                    style={{
                      left: `${toFraction(p.x, naturalSize.width) * 100}%`,
                      top: `${toFraction(p.y, naturalSize.height) * 100}%`,
                    }}
                  />
                ))}
                {objects?.map((o, i) => {
                  const left = toFraction(o.x_min, naturalSize.width)
                  const top = toFraction(o.y_min, naturalSize.height)
                  const right = toFraction(o.x_max, naturalSize.width)
                  const bottom = toFraction(o.y_max, naturalSize.height)
                  return (
                    <div
                      key={i}
                      className="absolute rounded-sm border-2 border-red-500 shadow"
                      style={{
                        left: `${left * 100}%`,
                        top: `${top * 100}%`,
                        width: `${(right - left) * 100}%`,
                        height: `${(bottom - top) * 100}%`,
                      }}
                    />
                  )
                })}
              </div>
            ) : (
              <div className="flex flex-col items-center gap-1 px-6 py-10 text-center">
                <Text variant="secondary">
                  {isImageLoading
                    ? "Loading image..."
                    : "Drop an image, or click to upload"}
                </Text>
                <Text variant="secondary" size="xs">
                  Or pick a sample below
                </Text>
              </div>
            )}
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => onSelectFile(e.target.files?.[0])}
          />

          <div className="flex gap-2">
            {SAMPLES.map((sample) => (
              <button
                key={sample.id}
                type="button"
                onClick={() => onPickSample(sample)}
                title={sample.label}
                className="size-14 shrink-0 overflow-hidden rounded-lg ring-1 ring-kumo-line transition-opacity hover:opacity-80"
              >
                <img
                  src={sample.src}
                  alt={sample.label}
                  className="size-full object-cover"
                />
              </button>
            ))}
          </div>
        </LayerCard>

        {/* Controls + results */}
        <LayerCard className="flex flex-col gap-4 p-4">
          <Tabs
            tabs={TASK_TABS}
            value={task}
            onValueChange={(v) => {
              setTask(v as MoondreamTask)
              setResponse(null)
              setError(null)
            }}
          />

          {task === "query" && (
            <>
              <Input
                label="Question"
                placeholder="What's in this image?"
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
              />
              <Switch
                label="Show reasoning trace"
                checked={reasoning}
                onCheckedChange={setReasoning}
              />
            </>
          )}

          {task === "caption" && (
            <Select
              label="Length"
              value={captionLength}
              onValueChange={(v) =>
                setCaptionLength(v as "short" | "normal" | "long")
              }
            >
              <Select.Option value="short">Short</Select.Option>
              <Select.Option value="normal">Normal</Select.Option>
              <Select.Option value="long">Long</Select.Option>
            </Select>
          )}

          {(task === "point" || task === "detect") && (
            <Input
              label="Target"
              placeholder="e.g. cherry tomato"
              value={target}
              onChange={(e) => setTarget(e.target.value)}
            />
          )}

          <Button
            variant="primary"
            onClick={onRun}
            disabled={!imageDataUrl || isRunning}
            loading={isRunning}
          >
            {isRunning ? "Running..." : `Run ${task}`}
          </Button>

          {error ? (
            <Text variant="error" size="sm">
              {error}
            </Text>
          ) : null}

          {response ? (
            <div className="flex flex-col gap-3 border-t border-kumo-line pt-4">
              <div className="flex flex-wrap gap-1.5">
                <Badge variant="success" appearance="dot">
                  first token {Math.round(response.result.metrics.ttft_ms)}ms
                </Badge>
                <Badge variant="secondary">
                  decode {Math.round(response.result.metrics.decode_time_ms)}
                  ms
                </Badge>
                <Badge variant="secondary">
                  server {response.timing.serverMs}ms
                </Badge>
                <Badge variant="outline">
                  round-trip {response.clientMs}ms
                </Badge>
              </div>
              <Text variant="secondary" size="xs">
                Published median for "{task}": ~{PUBLISHED_P50_MS[task]}ms
                end-to-end
              </Text>

              {task === "query" ? (
                <div className="flex flex-col gap-2">
                  {response.result.reasoning?.text ? (
                    <details className="rounded-lg bg-kumo-tint p-3">
                      <summary className="cursor-pointer text-sm font-medium">
                        Reasoning trace
                      </summary>
                      <div className="mt-2 whitespace-pre-wrap">
                        <Text variant="secondary" size="sm">
                          {response.result.reasoning.text}
                        </Text>
                      </div>
                    </details>
                  ) : null}
                  <Text>{response.result.answer}</Text>
                </div>
              ) : null}

              {task === "caption" ? (
                <Text>{response.result.caption}</Text>
              ) : null}

              {task === "point" ? (
                <Text variant="secondary" size="sm">
                  Found {points?.length ?? 0} point(s) for "{target || "person"}
                  " - see the markers on the image.
                </Text>
              ) : null}

              {task === "detect" ? (
                <Text variant="secondary" size="sm">
                  Found {objects?.length ?? 0} object(s) for "
                  {target || "person"}" - see the boxes on the image.
                </Text>
              ) : null}
            </div>
          ) : null}
        </LayerCard>
      </div>
    </div>
  )
}
