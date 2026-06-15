import type { AgentState, AgentType } from "../components/AgentCard";
import type { TimelineEvent } from "../components/AgentTimeline";
import type { ScheduleBlock } from "../components/WeeklyGrid";
import type { UserInput } from "../components/InputPanel";

type AgentUpdateCallback = (agents: Record<AgentType, AgentState>) => void;
type TimelineCallback = (event: TimelineEvent) => void;
type ScheduleCallback = (blocks: ScheduleBlock[]) => void;
type PhaseCallback = (phase: string) => void;

/**
 * Calls the FastAPI backend to generate the weekly schedule.
 * Streams updates in real time using a ReadableStream reader.
 */
export async function generateWeekPlan(
  input: UserInput,
  onAgentUpdate: AgentUpdateCallback,
  onTimelineEvent: TimelineCallback,
  onScheduleUpdate: ScheduleCallback,
  onPhaseChange: PhaseCallback
): Promise<string> {
  const BACKEND_URL = process.env.NEXT_PUBLIC_BACKEND_URL || "http://localhost:8000";
  
  const response = await fetch(`${BACKEND_URL}/api/plan`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(input),
  });

  if (!response.ok) {
    throw new Error(`Failed to generate week plan: ${response.statusText}`);
  }

  const reader = response.body?.getReader();
  if (!reader) {
    throw new Error("Response body is not readable");
  }

  const decoder = new TextDecoder();
  let buffer = "";
  let planId = "";

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;

    buffer += decoder.decode(value, { stream: true });
    
    // Split on double newlines which separate SSE messages
    const parts = buffer.split("\n\n");
    
    // Save the last (incomplete) block back into the buffer
    buffer = parts.pop() || "";

    for (const part of parts) {
      const lines = part.split("\n");
      for (const line of lines) {
        if (line.startsWith("data: ")) {
          const dataContent = line.slice(6).trim();
          try {
            const event = JSON.parse(dataContent);
            const { type, data } = event;
            
            switch (type) {
              case "plan_id":
                planId = data;
                break;
              case "phase":
                onPhaseChange(data);
                break;
              case "agent_update":
                onAgentUpdate(data);
                break;
              case "timeline_event":
                onTimelineEvent(data);
                break;
              case "schedule_update":
                onScheduleUpdate(data);
                break;
              case "error":
                console.error("Backend error received:", data);
                onPhaseChange(`Error: ${data}`);
                break;
            }
          } catch (e) {
            console.error("Failed to parse JSON line:", dataContent, e);
          }
        }
      }
    }
  }

  return planId;
}

/**
 * Fetches a previously generated plan from the database.
 */
export async function getSavedPlan(planId: string): Promise<any> {
  const BACKEND_URL = process.env.NEXT_PUBLIC_BACKEND_URL || "http://localhost:8000";
  const response = await fetch(`${BACKEND_URL}/api/plan/${planId}`);
  if (!response.ok) {
    throw new Error(`Failed to fetch saved plan: ${response.statusText}`);
  }
  return await response.json();
}
