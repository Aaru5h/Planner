import type { AgentState, AgentType } from "../components/AgentCard";
import type { TimelineEvent } from "../components/AgentTimeline";
import type { ScheduleBlock } from "../components/WeeklyGrid";
import type { UserInput } from "../components/InputPanel";

/**
 * Simulates the multi-agent planning process.
 * In production, this would connect to the FastAPI backend via SSE.
 * For the frontend demo, we simulate the agent thinking/negotiation loop.
 */

type AgentUpdateCallback = (agents: Record<AgentType, AgentState>) => void;
type TimelineCallback = (event: TimelineEvent) => void;
type ScheduleCallback = (blocks: ScheduleBlock[]) => void;
type PhaseCallback = (phase: string) => void;

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function makeAgent(type: AgentType): AgentState {
  return {
    type,
    status: "idle",
    currentThought: "",
    decisions: [],
    conflicts: [],
  };
}

function makeEvent(
  agent: AgentType,
  action: TimelineEvent["action"],
  message: string,
  details?: string
): TimelineEvent {
  const now = new Date();
  return {
    id: crypto.randomUUID(),
    timestamp: now.toLocaleTimeString("en-US", {
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
      hour12: false,
    }),
    agent,
    action,
    message,
    details,
  };
}

export async function runSimulation(
  input: UserInput,
  onAgentUpdate: AgentUpdateCallback,
  onTimelineEvent: TimelineCallback,
  onScheduleUpdate: ScheduleCallback,
  onPhaseChange: PhaseCallback
): Promise<void> {
  const agents: Record<AgentType, AgentState> = {
    goals: makeAgent("goals"),
    meetings: makeAgent("meetings"),
    fitness: makeAgent("fitness"),
    supervisor: makeAgent("supervisor"),
  };

  const update = () => onAgentUpdate({ ...agents });

  // ── Phase 1: Goals Agent analyzes ──
  onPhaseChange("Goals Agent is analyzing your priorities...");

  agents.goals.status = "thinking";
  agents.goals.currentThought =
    "Analyzing goal priorities based on urgency and estimated effort...";
  update();
  await delay(1200);

  onTimelineEvent(
    makeEvent(
      "goals",
      "propose",
      `Received ${input.goals.length} goals to schedule`,
      `High priority: ${input.goals.filter((g) => g.urgency === "high").length}, Medium: ${input.goals.filter((g) => g.urgency === "medium").length}, Low: ${input.goals.filter((g) => g.urgency === "low").length}`
    )
  );

  agents.goals.currentThought =
    "Scoring goals by urgency × effort to determine scheduling order...";
  update();
  await delay(1000);

  const sortedGoals = [...input.goals].sort((a, b) => {
    const urgencyScore = { high: 3, medium: 2, low: 1 };
    return urgencyScore[b.urgency] - urgencyScore[a.urgency];
  });

  agents.goals.decisions.push(
    `Prioritized ${sortedGoals.length} goals by urgency`
  );
  agents.goals.currentThought =
    "Allocating deep-work blocks in morning hours for peak cognitive performance...";
  update();
  await delay(1000);

  // Generate goal blocks
  const goalBlocks: ScheduleBlock[] = [];
  const DAYS_FULL = [
    "Monday",
    "Tuesday",
    "Wednesday",
    "Thursday",
    "Friday",
    "Saturday",
    "Sunday",
  ];
  let dayIdx = 0;
  let currentHour = 9;

  for (const goal of sortedGoals) {
    const hoursRemaining = goal.estimatedHours;
    const sessionHours = Math.min(hoursRemaining, 2);
    const sessions = Math.ceil(hoursRemaining / sessionHours);

    for (let s = 0; s < sessions && dayIdx < 5; s++) {
      if (currentHour + sessionHours > 12) {
        dayIdx++;
        currentHour = 9;
      }
      if (dayIdx >= 5) break;

      goalBlocks.push({
        id: crypto.randomUUID(),
        day: DAYS_FULL[dayIdx],
        startTime: `${String(currentHour).padStart(2, "0")}:00`,
        endTime: `${String(currentHour + sessionHours).padStart(2, "0")}:00`,
        title: goal.text,
        type: "goal",
        agent: "goals",
        reasoning: `${goal.urgency} priority, ${sessionHours}h deep work block`,
        priority: goal.urgency,
      });

      currentHour += sessionHours;
    }
  }

  agents.goals.decisions.push(
    `Scheduled ${goalBlocks.length} deep-work blocks across the week`
  );
  agents.goals.decisions.push(
    "Placed high-priority goals in morning slots (9-12) for peak focus"
  );

  onTimelineEvent(
    makeEvent(
      "goals",
      "propose",
      `Proposed ${goalBlocks.length} deep-work blocks`,
      "Morning slots prioritized for cognitive performance. High-urgency goals scheduled first."
    )
  );

  agents.goals.status = "done";
  update();
  await delay(600);

  // ── Phase 2: Meetings Agent checks conflicts ──
  onPhaseChange("Meetings Agent is checking for conflicts...");

  agents.meetings.status = "thinking";
  agents.meetings.currentThought =
    "Loading meeting schedule and checking for overlaps with proposed goal blocks...";
  update();
  await delay(1200);

  onTimelineEvent(
    makeEvent(
      "meetings",
      "propose",
      `Analyzing ${input.meetings.length} meetings against proposed schedule`
    )
  );

  // Check for conflicts
  const conflicts: string[] = [];
  const meetingBlocks: ScheduleBlock[] = [];

  for (const meeting of input.meetings) {
    meetingBlocks.push({
      id: crypto.randomUUID(),
      day: meeting.day,
      startTime: meeting.startTime,
      endTime: meeting.endTime,
      title: meeting.title,
      type: "meeting",
      agent: "meetings",
      reasoning: "Fixed meeting — cannot be moved",
    });

    // Check overlap with goal blocks
    const overlapping = goalBlocks.filter(
      (gb) =>
        gb.day === meeting.day &&
        gb.startTime < meeting.endTime &&
        gb.endTime > meeting.startTime
    );

    if (overlapping.length > 0) {
      const conflictMsg = `"${meeting.title}" (${meeting.day} ${meeting.startTime}-${meeting.endTime}) conflicts with "${overlapping[0].title}"`;
      conflicts.push(conflictMsg);

      agents.meetings.conflicts.push(conflictMsg);
      agents.meetings.currentThought = `Found conflict: ${conflictMsg}`;
      update();
      await delay(800);

      onTimelineEvent(
        makeEvent(
          "meetings",
          "conflict",
          `Conflict detected: ${meeting.title} overlaps with deep work`,
          conflictMsg
        )
      );
    }
  }

  agents.meetings.decisions.push(
    `Locked ${input.meetings.length} meetings into the schedule`
  );
  if (conflicts.length > 0) {
    agents.meetings.status = "conflict";
    agents.meetings.decisions.push(
      `Found ${conflicts.length} conflict(s) requiring supervisor resolution`
    );
  } else {
    agents.meetings.decisions.push("No conflicts detected with goal blocks");
    agents.meetings.status = "done";
  }
  update();
  await delay(600);

  // ── Phase 3: Fitness Agent places workouts ──
  onPhaseChange("Fitness Agent is scheduling workouts...");

  agents.fitness.status = "thinking";
  agents.fitness.currentThought = `Planning ${input.fitness.sessionsPerWeek} ${input.fitness.goal} sessions, preferred time: ${input.fitness.preferredTime}`;
  update();
  await delay(1000);

  onTimelineEvent(
    makeEvent(
      "fitness",
      "propose",
      `Scheduling ${input.fitness.sessionsPerWeek} weekly ${input.fitness.goal} sessions`,
      `${input.fitness.duration}min each, preferred: ${input.fitness.preferredTime}`
    )
  );

  const fitnessBlocks: ScheduleBlock[] = [];
  const fitnessTimeMap: Record<string, number> = {
    morning: 7,
    afternoon: 12,
    evening: 18,
  };
  const fitnessStartHour = fitnessTimeMap[input.fitness.preferredTime] || 7;
  const fitnessDurationHours = input.fitness.duration / 60;

  // Spread workouts across the week
  const workoutDays = [];
  const step = Math.floor(7 / input.fitness.sessionsPerWeek);
  for (let i = 0; i < input.fitness.sessionsPerWeek; i++) {
    workoutDays.push(Math.min(i * step, 6));
  }

  for (const wDay of workoutDays) {
    const endHour = fitnessStartHour + fitnessDurationHours;
    fitnessBlocks.push({
      id: crypto.randomUUID(),
      day: DAYS_FULL[wDay],
      startTime: `${String(fitnessStartHour).padStart(2, "0")}:00`,
      endTime: `${String(Math.floor(endHour)).padStart(2, "0")}:${String(
        Math.round((endHour % 1) * 60)
      ).padStart(2, "0")}`,
      title: `${input.fitness.goal.charAt(0).toUpperCase() + input.fitness.goal.slice(1)} Workout`,
      type: "fitness",
      agent: "fitness",
      reasoning: `${input.fitness.duration}min ${input.fitness.preferredTime} session`,
    });
  }

  agents.fitness.currentThought =
    "Checking workout slots don't overlap with deep work blocks...";
  update();
  await delay(800);

  // Check fitness conflicts
  const fitnessConflicts = fitnessBlocks.filter((fb) => {
    return [...goalBlocks, ...meetingBlocks].some(
      (existing) =>
        existing.day === fb.day &&
        existing.startTime < fb.endTime &&
        existing.endTime > fb.startTime
    );
  });

  if (fitnessConflicts.length > 0) {
    agents.fitness.conflicts.push(
      `${fitnessConflicts.length} workout(s) overlap with existing blocks`
    );
    agents.fitness.status = "conflict";

    onTimelineEvent(
      makeEvent(
        "fitness",
        "conflict",
        `${fitnessConflicts.length} workout slot(s) conflict with schedule`,
        "Requesting supervisor to find alternative times"
      )
    );
  } else {
    agents.fitness.status = "done";
  }

  agents.fitness.decisions.push(
    `Proposed ${fitnessBlocks.length} workout slots`
  );
  agents.fitness.decisions.push(
    `Each session: ${input.fitness.duration}min in the ${input.fitness.preferredTime}`
  );
  update();
  await delay(600);

  // ── Phase 4: Supervisor resolves ──
  onPhaseChange("Supervisor is resolving conflicts...");

  agents.supervisor.status = "thinking";
  agents.supervisor.currentThought =
    "Reviewing all agent proposals and identifying conflicts to resolve...";
  update();
  await delay(1000);

  const totalConflicts = conflicts.length + fitnessConflicts.length;

  onTimelineEvent(
    makeEvent(
      "supervisor",
      "negotiate",
      `Mediating ${totalConflicts} conflict(s) between agents`,
      "Applying priority rules: fixed meetings > high-priority goals > fitness > low-priority goals"
    )
  );

  // Resolve meeting conflicts by shifting goal blocks
  if (conflicts.length > 0) {
    agents.supervisor.currentThought =
      "Meetings are fixed — shifting conflicting goal blocks to afternoon slots...";
    update();
    await delay(1000);

    for (const meeting of input.meetings) {
      const overlapping = goalBlocks.filter(
        (gb) =>
          gb.day === meeting.day &&
          gb.startTime < meeting.endTime &&
          gb.endTime > meeting.startTime
      );

      for (const block of overlapping) {
        block.startTime = "14:00";
        block.endTime = "16:00";
        block.reasoning =
          "Moved to afternoon — original slot conflicted with meeting";
      }
    }

    agents.supervisor.decisions.push(
      `Shifted ${conflicts.length} deep-work block(s) to avoid meeting conflicts`
    );

    onTimelineEvent(
      makeEvent(
        "supervisor",
        "resolve",
        "Resolved meeting–goal conflicts",
        "Deep work blocks moved to 2-4pm afternoon slots"
      )
    );
  }

  // Resolve fitness conflicts
  if (fitnessConflicts.length > 0) {
    agents.supervisor.currentThought =
      "Adjusting workout times to avoid schedule collisions...";
    update();
    await delay(800);

    for (const fb of fitnessConflicts) {
      fb.startTime = "17:00";
      fb.endTime = `${String(
        17 + Math.ceil(input.fitness.duration / 60)
      ).padStart(2, "0")}:00`;
      fb.reasoning = "Moved to evening — original slot had conflicts";
    }

    agents.supervisor.decisions.push(
      `Rescheduled ${fitnessConflicts.length} workout(s) to evening slots`
    );

    onTimelineEvent(
      makeEvent(
        "supervisor",
        "resolve",
        "Resolved fitness–schedule conflicts",
        "Workouts moved to 5pm evening slots"
      )
    );
  }

  // Add buffer blocks
  const bufferBlocks: ScheduleBlock[] = [];
  for (const meeting of input.meetings) {
    const endHour = parseInt(meeting.endTime.split(":")[0]);
    const endMin = parseInt(meeting.endTime.split(":")[1]);
    const bufferEnd = endMin + 15 >= 60 ? endHour + 1 : endHour;
    const bufferEndMin = (endMin + 15) % 60;

    bufferBlocks.push({
      id: crypto.randomUUID(),
      day: meeting.day,
      startTime: meeting.endTime,
      endTime: `${String(bufferEnd).padStart(2, "0")}:${String(
        bufferEndMin
      ).padStart(2, "0")}`,
      title: "Buffer / Transition",
      type: "buffer",
      agent: "supervisor",
      reasoning: "15min buffer after meetings for context switching",
    });
  }

  agents.supervisor.decisions.push(
    `Added ${bufferBlocks.length} buffer zone(s) after meetings`
  );
  agents.supervisor.currentThought =
    "Finalizing schedule — all conflicts resolved";
  update();
  await delay(600);

  // Add break blocks
  const breakBlocks: ScheduleBlock[] = [];
  for (let d = 0; d < 5; d++) {
    breakBlocks.push({
      id: crypto.randomUUID(),
      day: DAYS_FULL[d],
      startTime: "12:00",
      endTime: "13:00",
      title: "Lunch Break",
      type: "break",
      agent: "supervisor",
      reasoning: "Mandatory lunch break for sustained productivity",
    });
  }

  // Final approval
  onTimelineEvent(
    makeEvent(
      "supervisor",
      "approve",
      "Final schedule approved",
      `${goalBlocks.length} deep work + ${meetingBlocks.length} meetings + ${fitnessBlocks.length} workouts + ${bufferBlocks.length} buffers + ${breakBlocks.length} breaks`
    )
  );

  agents.supervisor.status = "done";
  agents.goals.status = "done";
  agents.meetings.status = "done";
  agents.fitness.status = "done";

  // Clear conflicts
  agents.goals.conflicts = [];
  agents.meetings.conflicts = [];
  agents.fitness.conflicts = [];

  update();

  // Combine all blocks
  const allBlocks = [
    ...goalBlocks,
    ...meetingBlocks,
    ...fitnessBlocks,
    ...bufferBlocks,
    ...breakBlocks,
  ];

  onPhaseChange("Schedule complete!");
  onScheduleUpdate(allBlocks);
}
