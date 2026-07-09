import { createFileRoute } from "@tanstack/react-router"
import { MoondreamDemo } from "@/components/moondream-demo"

export const Route = createFileRoute("/")({
  component: MoondreamDemo,
})
