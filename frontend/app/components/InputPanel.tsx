"use client";

import { useState, useCallback, useEffect, useRef } from "react";
import {
  Target,
  Calendar,
  Dumbbell,
  Plus,
  X,
  Sparkles,
  ChevronRight,
  ChevronLeft,
  Clock,
  AlertCircle,
  CheckCircle2,
  Bot,
  Pencil,
  Shield,
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";

/* ─── Types (exported for page.tsx) ─── */
interface Goal {
  id: string;
  text: string;
  urgency: "high" | "medium" | "low";
  estimatedHours: number;
}

interface Meeting {
  id: string;
  title: string;
  day: string;
  startTime: string;
  endTime: string;
}

interface FitnessPreferences {
  goal: string;
  sessionsPerWeek: number;
  preferredTime: string;
  duration: number;
}

export interface UserInput {
  goals: Goal[];
  meetings: Meeting[];
  fitness: FitnessPreferences;
  workingHours: { start: string; end: string };
}

interface InputPanelProps {
  onSubmit: (input: UserInput) => void;
  isProcessing: boolean;
}

/* ─── Constants ─── */
const DAYS = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
  "Sunday",
];
const URGENCY_COLORS = {
  high: "text-red-400 bg-red-400/10 border-red-400/20",
  medium: "text-yellow-400 bg-yellow-400/10 border-yellow-400/20",
  low: "text-emerald-400 bg-emerald-400/10 border-emerald-400/20",
};

const STEP_LABELS = ["Hours", "Goals", "Meetings", "Fitness", "Review"];

/* ─── Agent conversation messages per step ─── */
const STEP_MESSAGES: string[][] = [
  [
    "Hello — I'm Aevum, your AI planning agent.",
    "I coordinate with three specialist agents to architect your ideal week. Let's start with the basics.",
    "What are your working hours?",
  ],
  [
    "Now — what are your big priorities this week?",
    "I'll score each by urgency and effort, then carve out focused deep-work blocks.",
  ],
  [
    "Any fixed meetings I should work around?",
    "I'll protect your focus time and flag conflicts before they happen.",
  ],
  [
    "Let's keep you performing at your peak.",
    "I'll slot workouts where they complement your energy curve — not compete with your focus blocks.",
  ],
  [
    "Here's your planning brief.",
    "Once you launch, I'll coordinate with the Goals, Meetings, and Fitness agents. The Supervisor will mediate any conflicts between them.",
  ],
];

/* ─── Smart feedback after user actions ─── */
const GOAL_FEEDBACK = [
  "Solid priority. I'll carve out focused time for this.",
  "Got it — this goes into the deep-work blocks.",
  "Added. I'll optimize the schedule around this.",
  "Noted. High-impact items get the prime morning slots.",
];

const MEETING_FEEDBACK = [
  "Locked in. I'll protect your focus around it.",
  "Got it. I'll buffer time before and after.",
  "Noted — I'll make sure nothing conflicts.",
  "Scheduled. Your deep work will route around it.",
];

/* ─── Component ─── */
export default function InputPanel({ onSubmit, isProcessing }: InputPanelProps) {
  const [step, setStep] = useState(0);
  const [isTyping, setIsTyping] = useState(true);
  const [seenSteps, setSeenSteps] = useState<Set<number>>(new Set());
  const [feedback, setFeedback] = useState<string | null>(null);
  const contentRef = useRef<HTMLDivElement>(null);

  // ─── Data state ───
  const [workStart, setWorkStart] = useState("09:00");
  const [workEnd, setWorkEnd] = useState("18:00");

  const [goals, setGoals] = useState<Goal[]>([]);
  const [newGoal, setNewGoal] = useState("");
  const [newGoalUrgency, setNewGoalUrgency] = useState<"high" | "medium" | "low">("medium");
  const [newGoalHours, setNewGoalHours] = useState(2);

  const [meetings, setMeetings] = useState<Meeting[]>([]);
  const [newMeetingTitle, setNewMeetingTitle] = useState("");
  const [newMeetingDay, setNewMeetingDay] = useState("Monday");
  const [newMeetingStart, setNewMeetingStart] = useState("10:00");
  const [newMeetingEnd, setNewMeetingEnd] = useState("11:00");

  const [fitness, setFitness] = useState<FitnessPreferences>({
    goal: "general",
    sessionsPerWeek: 3,
    preferredTime: "morning",
    duration: 45,
  });

  // ─── Typing animation on step change ───
  useEffect(() => {
    if (seenSteps.has(step)) {
      setIsTyping(false);
      return;
    }
    setIsTyping(true);
    setFeedback(null);
    const timer = setTimeout(() => {
      setIsTyping(false);
      setSeenSteps((prev) => new Set([...prev, step]));
    }, 1200);
    return () => clearTimeout(timer);
  }, [step, seenSteps]);

  // ─── Show smart feedback ───
  const showFeedback = (messages: string[]) => {
    setFeedback(messages[Math.floor(Math.random() * messages.length)]);
    setTimeout(() => setFeedback(null), 3000);
  };

  // ─── Actions ───
  const addGoal = useCallback(() => {
    if (!newGoal.trim()) return;
    setGoals((prev) => [
      ...prev,
      {
        id: crypto.randomUUID(),
        text: newGoal.trim(),
        urgency: newGoalUrgency,
        estimatedHours: newGoalHours,
      },
    ]);
    setNewGoal("");
    showFeedback(GOAL_FEEDBACK);
  }, [newGoal, newGoalUrgency, newGoalHours]);

  const addMeeting = useCallback(() => {
    if (!newMeetingTitle.trim()) return;
    setMeetings((prev) => [
      ...prev,
      {
        id: crypto.randomUUID(),
        title: newMeetingTitle.trim(),
        day: newMeetingDay,
        startTime: newMeetingStart,
        endTime: newMeetingEnd,
      },
    ]);
    setNewMeetingTitle("");
    showFeedback(MEETING_FEEDBACK);
  }, [newMeetingTitle, newMeetingDay, newMeetingStart, newMeetingEnd]);

  const handleLaunch = () => {
    onSubmit({
      goals,
      meetings,
      fitness,
      workingHours: { start: workStart, end: workEnd },
    });
  };

  const canLaunch = goals.length > 0 || meetings.length > 0;

  // ─── Helpers ───
  const formatTime = (t: string) => {
    const [h, m] = t.split(":").map(Number);
    const ampm = h >= 12 ? "PM" : "AM";
    const hr = h % 12 || 12;
    return `${hr}:${m.toString().padStart(2, "0")} ${ampm}`;
  };

  const completedStepSummaries = [
    `Working hours: ${formatTime(workStart)} – ${formatTime(workEnd)}`,
    `${goals.length} goal${goals.length !== 1 ? "s" : ""} queued`,
    `${meetings.length} meeting${meetings.length !== 1 ? "s" : ""} locked`,
    `${fitness.sessionsPerWeek}× ${fitness.goal} / week`,
  ];

  return (
    <div className="glass-elevated rounded-2xl overflow-hidden">
      {/* ═══ Agent Header ═══ */}
      <div className="px-6 pt-5 pb-4 flex items-center gap-3">
        {/* Avatar */}
        <div className="relative">
          <div
            className={`w-10 h-10 rounded-2xl bg-gradient-to-br from-goals via-meetings to-fitness flex items-center justify-center ${
              isTyping ? "animate-pulse" : ""
            }`}
          >
            <Bot className="w-5 h-5 text-white" />
          </div>
          <div className="absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 rounded-full bg-emerald-500 border-2 border-surface-elevated" />
        </div>

        {/* Name + status */}
        <div className="flex-1 min-w-0">
          <h3
            className="text-base text-text-primary tracking-tight"
            style={{ fontFamily: "'Instrument Serif', serif" }}
          >
            Aevum Planning Agent
          </h3>
          <p className="text-[11px] text-text-muted">
            {isTyping ? "typing..." : "online · ready to plan"}
          </p>
        </div>

        {/* Step label */}
        <div className="hidden sm:flex items-center gap-2 text-xs text-text-muted bg-surface rounded-full px-3 py-1.5">
          <span className="text-text-secondary font-medium">
            {step + 1}
          </span>
          <span>/</span>
          <span>5</span>
          <span className="text-text-secondary">{STEP_LABELS[step]}</span>
        </div>
      </div>

      {/* ═══ Progress Bar ═══ */}
      <div className="px-6 pb-4">
        <div className="h-[3px] bg-surface rounded-full overflow-hidden">
          <motion.div
            className="h-full bg-gradient-to-r from-goals via-meetings to-fitness rounded-full"
            animate={{ width: `${((step + 1) / 5) * 100}%` }}
            transition={{ duration: 0.5, ease: "easeOut" }}
          />
        </div>
      </div>

      {/* ═══ Completed Steps (collapsed summaries) ═══ */}
      <AnimatePresence>
        {step > 0 && (
          <motion.div
            initial={{ opacity: 0, height: 0 }}
            animate={{ opacity: 1, height: "auto" }}
            className="px-6 space-y-1.5 pb-3"
          >
            {Array.from({ length: step }, (_, i) => (
              <motion.div
                key={i}
                initial={{ opacity: 0, x: -12 }}
                animate={{ opacity: 1, x: 0 }}
                transition={{ delay: i * 0.05 }}
                className="flex items-center gap-2.5 py-1.5 px-3 rounded-lg bg-surface/60 group"
              >
                <CheckCircle2 className="w-3.5 h-3.5 text-fitness flex-shrink-0" />
                <span className="text-xs text-text-secondary flex-1 truncate">
                  {completedStepSummaries[i]}
                </span>
                <button
                  onClick={() => setStep(i)}
                  className="text-[10px] text-text-muted hover:text-text-secondary transition-colors opacity-0 group-hover:opacity-100 cursor-pointer flex items-center gap-1"
                >
                  <Pencil className="w-2.5 h-2.5" />
                  Edit
                </button>
              </motion.div>
            ))}
          </motion.div>
        )}
      </AnimatePresence>

      {/* ═══ Agent Message + Content ═══ */}
      <div ref={contentRef} className="px-6 pb-2">
        <AnimatePresence mode="wait">
          {isTyping ? (
            /* Typing indicator */
            <motion.div
              key="typing"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="flex items-start gap-3 py-4"
            >
              <div className="w-7 h-7 rounded-xl bg-gradient-to-br from-goals to-meetings flex items-center justify-center flex-shrink-0">
                <Bot className="w-3.5 h-3.5 text-white" />
              </div>
              <div className="flex items-center gap-1.5 pt-2">
                <div className="w-2 h-2 rounded-full bg-text-muted typing-dot" />
                <div className="w-2 h-2 rounded-full bg-text-muted typing-dot" />
                <div className="w-2 h-2 rounded-full bg-text-muted typing-dot" />
              </div>
            </motion.div>
          ) : (
            /* Agent messages + step input */
            <motion.div
              key={`step-${step}`}
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -12 }}
              transition={{ duration: 0.35 }}
            >
              {/* Agent messages */}
              <div className="flex items-start gap-3 mb-5">
                <div className="w-7 h-7 rounded-xl bg-gradient-to-br from-goals to-meetings flex items-center justify-center flex-shrink-0 mt-0.5">
                  <Bot className="w-3.5 h-3.5 text-white" />
                </div>
                <div className="flex-1 space-y-1.5">
                  {STEP_MESSAGES[step].map((msg, i) => (
                    <motion.p
                      key={i}
                      initial={{ opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{ delay: i * 0.15 }}
                      className={`text-sm leading-relaxed ${
                        i === 0 ? "text-text-primary" : "text-text-secondary"
                      }`}
                    >
                      {msg}
                    </motion.p>
                  ))}
                </div>
              </div>

              {/* Smart feedback after action */}
              <AnimatePresence>
                {feedback && (
                  <motion.div
                    initial={{ opacity: 0, y: -6, height: 0 }}
                    animate={{ opacity: 1, y: 0, height: "auto" }}
                    exit={{ opacity: 0, y: -6, height: 0 }}
                    className="flex items-center gap-2.5 mb-4 ml-10"
                  >
                    <Sparkles className="w-3.5 h-3.5 text-goals flex-shrink-0" />
                    <span className="text-xs text-goals/80 italic">
                      {feedback}
                    </span>
                  </motion.div>
                )}
              </AnimatePresence>

              {/* ─── Step-specific inputs ─── */}
              <div className="ml-10 bg-surface border border-border-subtle rounded-xl p-5">
                {step === 0 && (
                  <StepWorkingHours
                    workStart={workStart}
                    workEnd={workEnd}
                    onStartChange={setWorkStart}
                    onEndChange={setWorkEnd}
                  />
                )}
                {step === 1 && (
                  <StepGoals
                    goals={goals}
                    newGoal={newGoal}
                    newGoalUrgency={newGoalUrgency}
                    newGoalHours={newGoalHours}
                    onNewGoalChange={setNewGoal}
                    onUrgencyChange={setNewGoalUrgency}
                    onHoursChange={setNewGoalHours}
                    onAddGoal={addGoal}
                    onRemoveGoal={(id) =>
                      setGoals((prev) => prev.filter((g) => g.id !== id))
                    }
                  />
                )}
                {step === 2 && (
                  <StepMeetings
                    meetings={meetings}
                    title={newMeetingTitle}
                    day={newMeetingDay}
                    start={newMeetingStart}
                    end={newMeetingEnd}
                    onTitleChange={setNewMeetingTitle}
                    onDayChange={setNewMeetingDay}
                    onStartChange={setNewMeetingStart}
                    onEndChange={setNewMeetingEnd}
                    onAdd={addMeeting}
                    onRemove={(id) =>
                      setMeetings((prev) => prev.filter((m) => m.id !== id))
                    }
                  />
                )}
                {step === 3 && (
                  <StepFitness
                    fitness={fitness}
                    onChange={setFitness}
                  />
                )}
                {step === 4 && (
                  <StepReview
                    goals={goals}
                    meetings={meetings}
                    fitness={fitness}
                    workStart={workStart}
                    workEnd={workEnd}
                    formatTime={formatTime}
                  />
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* ═══ Navigation Footer ═══ */}
      <div className="px-6 py-4 mt-2 border-t border-border-subtle flex items-center justify-between gap-3">
        {step > 0 ? (
          <button
            onClick={() => setStep((s) => s - 1)}
            className="flex items-center gap-1.5 text-sm text-text-muted hover:text-text-secondary transition-colors cursor-pointer"
          >
            <ChevronLeft className="w-4 h-4" />
            Back
          </button>
        ) : (
          <div />
        )}

        {step < 4 ? (
          <button
            onClick={() => setStep((s) => s + 1)}
            className="flex items-center gap-2 px-5 py-2.5 rounded-xl bg-surface text-sm text-text-primary border border-border-subtle hover:bg-surface-elevated hover:border-border-default transition-all cursor-pointer"
          >
            Continue
            <ChevronRight className="w-4 h-4" />
          </button>
        ) : (
          <button
            onClick={handleLaunch}
            disabled={isProcessing || !canLaunch}
            className="flex items-center gap-2 px-6 py-2.5 rounded-xl text-sm font-semibold transition-all cursor-pointer disabled:cursor-not-allowed disabled:opacity-40 bg-gradient-to-r from-goals via-meetings to-fitness text-white hover:shadow-lg hover:shadow-goals/20"
          >
            {isProcessing ? (
              <>
                <div className="flex gap-1">
                  <div className="w-1.5 h-1.5 rounded-full bg-white typing-dot" />
                  <div className="w-1.5 h-1.5 rounded-full bg-white typing-dot" />
                  <div className="w-1.5 h-1.5 rounded-full bg-white typing-dot" />
                </div>
                Agents coordinating...
              </>
            ) : (
              <>
                <Sparkles className="w-4 h-4" />
                Launch AI Agents
                <ChevronRight className="w-4 h-4" />
              </>
            )}
          </button>
        )}
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════════════════
   Step sub-components (kept in same file for co-location)
   ═══════════════════════════════════════════════════════ */

/* ─── Step 0: Working Hours ─── */
function StepWorkingHours({
  workStart,
  workEnd,
  onStartChange,
  onEndChange,
}: {
  workStart: string;
  workEnd: string;
  onStartChange: (v: string) => void;
  onEndChange: (v: string) => void;
}) {
  return (
    <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4">
      <Clock className="w-5 h-5 text-text-muted flex-shrink-0" />
      <div className="flex items-center gap-3 flex-1">
        <div className="flex-1">
          <label className="text-[10px] uppercase tracking-wider text-text-muted mb-1.5 block">
            Start
          </label>
          <input
            type="time"
            value={workStart}
            onChange={(e) => onStartChange(e.target.value)}
            className="w-full bg-surface-elevated border border-border-subtle rounded-lg px-3 py-2 text-sm text-text-primary focus:outline-none focus:border-goals/50 transition-colors [color-scheme:dark]"
          />
        </div>
        <span className="text-text-muted text-sm mt-5">→</span>
        <div className="flex-1">
          <label className="text-[10px] uppercase tracking-wider text-text-muted mb-1.5 block">
            End
          </label>
          <input
            type="time"
            value={workEnd}
            onChange={(e) => onEndChange(e.target.value)}
            className="w-full bg-surface-elevated border border-border-subtle rounded-lg px-3 py-2 text-sm text-text-primary focus:outline-none focus:border-goals/50 transition-colors [color-scheme:dark]"
          />
        </div>
      </div>
    </div>
  );
}

/* ─── Step 1: Goals ─── */
function StepGoals({
  goals,
  newGoal,
  newGoalUrgency,
  newGoalHours,
  onNewGoalChange,
  onUrgencyChange,
  onHoursChange,
  onAddGoal,
  onRemoveGoal,
}: {
  goals: Goal[];
  newGoal: string;
  newGoalUrgency: "high" | "medium" | "low";
  newGoalHours: number;
  onNewGoalChange: (v: string) => void;
  onUrgencyChange: (v: "high" | "medium" | "low") => void;
  onHoursChange: (v: number) => void;
  onAddGoal: () => void;
  onRemoveGoal: (id: string) => void;
}) {
  return (
    <div>
      {/* Input */}
      <div className="flex gap-2 mb-3">
        <input
          type="text"
          placeholder="e.g., Ship landing page redesign"
          value={newGoal}
          onChange={(e) => onNewGoalChange(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && onAddGoal()}
          className="flex-1 bg-surface-elevated border border-border-subtle rounded-xl px-4 py-2.5 text-sm text-text-primary placeholder:text-text-muted focus:outline-none focus:border-goals/50 focus:ring-1 focus:ring-goals/20 transition-all"
        />
        <button
          onClick={onAddGoal}
          disabled={!newGoal.trim()}
          className="px-4 py-2.5 bg-goals/20 text-goals rounded-xl text-sm font-medium hover:bg-goals/30 transition-colors disabled:opacity-30 disabled:cursor-not-allowed flex items-center gap-1.5 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Add
        </button>
      </div>

      {/* Options row */}
      <div className="flex gap-3 mb-4 flex-wrap">
        <div className="flex items-center gap-2">
          <AlertCircle className="w-3.5 h-3.5 text-text-muted" />
          <span className="text-xs text-text-muted">Priority:</span>
          <div className="flex gap-1">
            {(["high", "medium", "low"] as const).map((u) => (
              <button
                key={u}
                onClick={() => onUrgencyChange(u)}
                className={`px-2.5 py-1 rounded-lg text-xs font-medium capitalize border transition-all cursor-pointer ${
                  newGoalUrgency === u
                    ? URGENCY_COLORS[u]
                    : "text-text-muted border-border-subtle hover:border-border-default"
                }`}
              >
                {u}
              </button>
            ))}
          </div>
        </div>
        <div className="flex items-center gap-2 ml-auto">
          <Clock className="w-3.5 h-3.5 text-text-muted" />
          <span className="text-xs text-text-muted">Hours:</span>
          <input
            type="number"
            min={0.5}
            max={20}
            step={0.5}
            value={newGoalHours}
            onChange={(e) => onHoursChange(Number(e.target.value))}
            className="w-16 bg-surface-elevated border border-border-subtle rounded-lg px-2 py-1 text-xs text-text-primary text-center focus:outline-none focus:border-goals/50 transition-colors"
          />
        </div>
      </div>

      {/* Goals list */}
      <div className="space-y-1.5 max-h-[180px] overflow-y-auto pr-1">
        <AnimatePresence>
          {goals.map((goal) => (
            <motion.div
              key={goal.id}
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              className="flex items-center gap-3 bg-surface-elevated border border-border-subtle rounded-xl px-4 py-2.5 group shine-hover"
            >
              <div
                className={`w-2 h-2 rounded-full ${
                  goal.urgency === "high"
                    ? "bg-red-400"
                    : goal.urgency === "medium"
                    ? "bg-yellow-400"
                    : "bg-emerald-400"
                }`}
              />
              <span className="text-sm text-text-primary flex-1">
                {goal.text}
              </span>
              <span className="text-xs text-text-muted font-mono">
                {goal.estimatedHours}h
              </span>
              <button
                onClick={() => onRemoveGoal(goal.id)}
                className="opacity-0 group-hover:opacity-100 text-text-muted hover:text-red-400 transition-all cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </motion.div>
          ))}
        </AnimatePresence>
        {goals.length === 0 && (
          <div className="text-center py-6 text-text-muted text-xs">
            <Target className="w-6 h-6 mx-auto mb-2 opacity-30" />
            No goals yet — what do you want to accomplish?
          </div>
        )}
      </div>
    </div>
  );
}

/* ─── Step 2: Meetings ─── */
function StepMeetings({
  meetings,
  title,
  day,
  start,
  end,
  onTitleChange,
  onDayChange,
  onStartChange,
  onEndChange,
  onAdd,
  onRemove,
}: {
  meetings: Meeting[];
  title: string;
  day: string;
  start: string;
  end: string;
  onTitleChange: (v: string) => void;
  onDayChange: (v: string) => void;
  onStartChange: (v: string) => void;
  onEndChange: (v: string) => void;
  onAdd: () => void;
  onRemove: (id: string) => void;
}) {
  return (
    <div>
      {/* Row 1: Title + Day */}
      <div className="flex gap-2 mb-2">
        <input
          type="text"
          placeholder="Meeting title"
          value={title}
          onChange={(e) => onTitleChange(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && onAdd()}
          className="flex-1 bg-surface-elevated border border-border-subtle rounded-xl px-4 py-2.5 text-sm text-text-primary placeholder:text-text-muted focus:outline-none focus:border-meetings/50 focus:ring-1 focus:ring-meetings/20 transition-all"
        />
        <select
          value={day}
          onChange={(e) => onDayChange(e.target.value)}
          className="bg-surface-elevated border border-border-subtle rounded-xl px-3 py-2.5 text-sm text-text-primary focus:outline-none focus:border-meetings/50 transition-colors appearance-none cursor-pointer"
        >
          {DAYS.map((d) => (
            <option key={d} value={d}>
              {d.slice(0, 3)}
            </option>
          ))}
        </select>
      </div>

      {/* Row 2: Times + Add */}
      <div className="flex gap-2 mb-4">
        <input
          type="time"
          value={start}
          onChange={(e) => onStartChange(e.target.value)}
          className="flex-1 bg-surface-elevated border border-border-subtle rounded-xl px-3 py-2.5 text-sm text-text-primary focus:outline-none focus:border-meetings/50 transition-colors [color-scheme:dark]"
        />
        <span className="text-text-muted text-sm self-center">→</span>
        <input
          type="time"
          value={end}
          onChange={(e) => onEndChange(e.target.value)}
          className="flex-1 bg-surface-elevated border border-border-subtle rounded-xl px-3 py-2.5 text-sm text-text-primary focus:outline-none focus:border-meetings/50 transition-colors [color-scheme:dark]"
        />
        <button
          onClick={onAdd}
          disabled={!title.trim()}
          className="px-4 py-2.5 bg-meetings/20 text-meetings rounded-xl text-sm font-medium hover:bg-meetings/30 transition-colors disabled:opacity-30 disabled:cursor-not-allowed flex items-center gap-1.5 cursor-pointer"
        >
          <Plus className="w-4 h-4" />
          Add
        </button>
      </div>

      {/* Meetings list */}
      <div className="space-y-1.5 max-h-[180px] overflow-y-auto pr-1">
        <AnimatePresence>
          {meetings.map((m) => (
            <motion.div
              key={m.id}
              initial={{ opacity: 0, height: 0 }}
              animate={{ opacity: 1, height: "auto" }}
              exit={{ opacity: 0, height: 0 }}
              className="flex items-center gap-3 bg-surface-elevated border border-border-subtle rounded-xl px-4 py-2.5 group shine-hover"
            >
              <div className="w-2 h-2 rounded-full bg-meetings" />
              <span className="text-sm text-text-primary flex-1">
                {m.title}
              </span>
              <span className="text-xs text-text-muted font-mono">
                {m.day.slice(0, 3)}
              </span>
              <span className="text-xs text-meetings/70 font-mono">
                {m.startTime}–{m.endTime}
              </span>
              <button
                onClick={() => onRemove(m.id)}
                className="opacity-0 group-hover:opacity-100 text-text-muted hover:text-red-400 transition-all cursor-pointer"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </motion.div>
          ))}
        </AnimatePresence>
        {meetings.length === 0 && (
          <div className="text-center py-6 text-text-muted text-xs">
            <Calendar className="w-6 h-6 mx-auto mb-2 opacity-30" />
            No meetings yet — add your recurring commitments.
          </div>
        )}
      </div>
    </div>
  );
}

/* ─── Step 3: Fitness ─── */
function StepFitness({
  fitness,
  onChange,
}: {
  fitness: FitnessPreferences;
  onChange: (fn: (prev: FitnessPreferences) => FitnessPreferences) => void;
}) {
  return (
    <div className="space-y-5">
      {/* Goal */}
      <div>
        <label className="text-[10px] uppercase tracking-wider text-text-muted mb-2 block">
          Fitness Goal
        </label>
        <div className="grid grid-cols-3 gap-2">
          {[
            { id: "general", label: "General Fitness", emoji: "💪" },
            { id: "strength", label: "Strength", emoji: "🏋️" },
            { id: "cardio", label: "Cardio", emoji: "🏃" },
          ].map((g) => (
            <button
              key={g.id}
              onClick={() => onChange((p) => ({ ...p, goal: g.id }))}
              className={`p-3 rounded-xl text-sm font-medium border transition-all cursor-pointer ${
                fitness.goal === g.id
                  ? "bg-fitness/10 text-fitness border-fitness/30"
                  : "bg-surface-elevated text-text-muted border-border-subtle hover:border-border-default"
              }`}
            >
              <span className="text-lg block mb-1">{g.emoji}</span>
              {g.label}
            </button>
          ))}
        </div>
      </div>

      {/* Sessions */}
      <div>
        <label className="text-[10px] uppercase tracking-wider text-text-muted mb-2 block">
          Sessions per week: <span className="text-text-secondary font-semibold">{fitness.sessionsPerWeek}</span>
        </label>
        <input
          type="range"
          min={1}
          max={7}
          value={fitness.sessionsPerWeek}
          onChange={(e) =>
            onChange((p) => ({ ...p, sessionsPerWeek: Number(e.target.value) }))
          }
          className="w-full accent-fitness"
        />
        <div className="flex justify-between text-[10px] text-text-muted mt-1">
          <span>1</span>
          <span>7</span>
        </div>
      </div>

      {/* Preferred Time */}
      <div>
        <label className="text-[10px] uppercase tracking-wider text-text-muted mb-2 block">
          Preferred Time
        </label>
        <div className="grid grid-cols-3 gap-2">
          {[
            { id: "morning", label: "Morning", time: "6–9am" },
            { id: "afternoon", label: "Afternoon", time: "12–2pm" },
            { id: "evening", label: "Evening", time: "5–8pm" },
          ].map((t) => (
            <button
              key={t.id}
              onClick={() => onChange((p) => ({ ...p, preferredTime: t.id }))}
              className={`p-3 rounded-xl text-sm font-medium border transition-all cursor-pointer ${
                fitness.preferredTime === t.id
                  ? "bg-fitness/10 text-fitness border-fitness/30"
                  : "bg-surface-elevated text-text-muted border-border-subtle hover:border-border-default"
              }`}
            >
              {t.label}
              <span className="block text-[10px] opacity-60 mt-0.5">
                {t.time}
              </span>
            </button>
          ))}
        </div>
      </div>

      {/* Duration */}
      <div>
        <label className="text-[10px] uppercase tracking-wider text-text-muted mb-2 block">
          Duration: <span className="text-text-secondary font-semibold">{fitness.duration} min</span>
        </label>
        <input
          type="range"
          min={15}
          max={90}
          step={15}
          value={fitness.duration}
          onChange={(e) =>
            onChange((p) => ({ ...p, duration: Number(e.target.value) }))
          }
          className="w-full accent-fitness"
        />
        <div className="flex justify-between text-[10px] text-text-muted mt-1">
          <span>15m</span>
          <span>90m</span>
        </div>
      </div>
    </div>
  );
}

/* ─── Step 4: Review & Launch ─── */
function StepReview({
  goals,
  meetings,
  fitness,
  workStart,
  workEnd,
  formatTime,
}: {
  goals: Goal[];
  meetings: Meeting[];
  fitness: FitnessPreferences;
  workStart: string;
  workEnd: string;
  formatTime: (t: string) => string;
}) {
  const totalHours = goals.reduce((sum, g) => sum + g.estimatedHours, 0);

  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
      {/* Working Hours */}
      <div className="p-4 rounded-xl bg-surface-elevated border border-border-subtle">
        <div className="flex items-center gap-2 mb-3">
          <Clock className="w-4 h-4 text-text-muted" />
          <span className="text-xs font-medium text-text-secondary uppercase tracking-wider">
            Hours
          </span>
        </div>
        <p className="text-sm text-text-primary font-mono">
          {formatTime(workStart)} – {formatTime(workEnd)}
        </p>
      </div>

      {/* Goals */}
      <div className="p-4 rounded-xl bg-surface-elevated border border-border-subtle">
        <div className="flex items-center gap-2 mb-3">
          <Target className="w-4 h-4 text-goals" />
          <span className="text-xs font-medium text-text-secondary uppercase tracking-wider">
            Goals ({goals.length})
          </span>
          <span className="text-[10px] text-text-muted ml-auto font-mono">
            {totalHours}h total
          </span>
        </div>
        {goals.length > 0 ? (
          <ul className="space-y-1">
            {goals.map((g) => (
              <li
                key={g.id}
                className="text-xs text-text-secondary flex items-center gap-2"
              >
                <div
                  className={`w-1.5 h-1.5 rounded-full ${
                    g.urgency === "high"
                      ? "bg-red-400"
                      : g.urgency === "medium"
                      ? "bg-yellow-400"
                      : "bg-emerald-400"
                  }`}
                />
                <span className="truncate">{g.text}</span>
                <span className="text-text-muted font-mono ml-auto">
                  {g.estimatedHours}h
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-xs text-text-muted italic">None added</p>
        )}
      </div>

      {/* Meetings */}
      <div className="p-4 rounded-xl bg-surface-elevated border border-border-subtle">
        <div className="flex items-center gap-2 mb-3">
          <Calendar className="w-4 h-4 text-meetings" />
          <span className="text-xs font-medium text-text-secondary uppercase tracking-wider">
            Meetings ({meetings.length})
          </span>
        </div>
        {meetings.length > 0 ? (
          <ul className="space-y-1">
            {meetings.map((m) => (
              <li
                key={m.id}
                className="text-xs text-text-secondary flex items-center gap-2"
              >
                <div className="w-1.5 h-1.5 rounded-full bg-meetings" />
                <span className="truncate">{m.title}</span>
                <span className="text-text-muted font-mono ml-auto">
                  {m.day.slice(0, 3)} {m.startTime}
                </span>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-xs text-text-muted italic">None added</p>
        )}
      </div>

      {/* Fitness */}
      <div className="p-4 rounded-xl bg-surface-elevated border border-border-subtle">
        <div className="flex items-center gap-2 mb-3">
          <Dumbbell className="w-4 h-4 text-fitness" />
          <span className="text-xs font-medium text-text-secondary uppercase tracking-wider">
            Fitness
          </span>
        </div>
        <div className="space-y-1 text-xs text-text-secondary">
          <p className="capitalize">{fitness.goal}</p>
          <p>
            {fitness.sessionsPerWeek}× per week · {fitness.duration}min ·{" "}
            {fitness.preferredTime}
          </p>
        </div>
      </div>
    </div>
  );
}
