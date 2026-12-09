import { createFileRoute } from "@tanstack/react-router";
import { LearningsPage } from "@/features/learnings/learnings-page";

export const Route = createFileRoute("/employee/learnings")({ component: LearningsPage });
