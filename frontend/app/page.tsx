"use client";

import { useState, useCallback, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Bot,
  Cpu,
  GitMerge,
  Calendar,
  Sparkles,
  Layers,
  Zap,
  Target,
  Dumbbell,
  Shield,
  ChevronDown,
} from "lucide-react";

import InputPanel, { type UserInput } from "./components/InputPanel";
import AgentCard, {
  type AgentState,
  type AgentType,
} from "./components/AgentCard";
import WeeklyGrid, { type ScheduleBlock } from "./components/WeeklyGrid";
import AgentTimeline, {
  type TimelineEvent,
} from "./components/AgentTimeline";
import { generateWeekPlan } from "./lib/api";

/* ─── Agent initial state helper ─── */
function defaultAgent(type: AgentType): AgentState {
  return {
    type,
    status: "idle",
    currentThought: "",
    decisions: [],
    conflicts: [],
  };
}

export default function Home() {
  const [isProcessing, setIsProcessing] = useState(false);
  const [hasResult, setHasResult] = useState(false);
  const [currentPhase, setCurrentPhase] = useState("");

  const [agents, setAgents] = useState<Record<AgentType, AgentState>>({
    goals: defaultAgent("goals"),
    meetings: defaultAgent("meetings"),
    fitness: defaultAgent("fitness"),
    supervisor: defaultAgent("supervisor"),
  });

  const [timelineEvents, setTimelineEvents] = useState<TimelineEvent[]>([]);
  const [scheduleBlocks, setScheduleBlocks] = useState<ScheduleBlock[]>([]);

  const plannerRef = useRef<HTMLDivElement>(null);
  const agentRef = useRef<HTMLDivElement>(null);
  const scheduleRef = useRef<HTMLDivElement>(null);

  const handleSubmit = useCallback(async (input: UserInput) => {
    setIsProcessing(true);
    setHasResult(false);
    setTimelineEvents([]);
    setScheduleBlocks([]);

    setTimeout(() => {
      agentRef.current?.scrollIntoView({ behavior: "smooth" });
    }, 200);

    try {
      await generateWeekPlan(
        input,
        (updated) => setAgents({ ...updated }),
        (event) => setTimelineEvents((prev) => [...prev, event]),
        (blocks) => {
          setScheduleBlocks(blocks);
          setHasResult(true);
          setIsProcessing(false);
          setTimeout(() => {
            scheduleRef.current?.scrollIntoView({ behavior: "smooth" });
          }, 400);
        },
        (phase) => setCurrentPhase(phase)
      );
    } catch (error) {
      console.error("Failed to generate plan:", error);
      setIsProcessing(false);
    }
  }, []);

  const scrollToPlanner = () =>
    plannerRef.current?.scrollIntoView({ behavior: "smooth" });

  return (
    <>
      {/* ═══════════════════════════════════════════════════════════
          HERO — fullscreen video, glassmorphic nav, cinematic type
          ═══════════════════════════════════════════════════════════ */}
      <section className="relative min-h-dvh flex flex-col overflow-hidden">
        {/* Video Background */}
        <video
          autoPlay
          loop
          muted
          playsInline
          className="absolute inset-0 w-full h-full object-cover z-0"
        >
          <source
            src="https://d8j0ntlcm91z4.cloudfront.net/user_38xzZboKViGWJOttwIXH07lWA1P/hf_20260314_131748_f2ca2a28-fed7-44c8-b9a9-bd9acdd5ec31.mp4"
            type="video/mp4"
          />
        </video>

        {/* Video overlay — cinematic gradient → navy */}
        <div className="absolute inset-0 z-[1] bg-gradient-to-b from-[#002b42]/60 via-[#002b42]/30 to-[#002b42]" />

        {/* ─── Navigation ─── */}
        <nav className="relative z-10 flex items-center justify-between px-8 py-6 max-w-7xl mx-auto w-full animate-fade-rise">
          {/* Logo */}
          <div
            className="text-3xl tracking-tight text-foreground cursor-default select-none"
            style={{ fontFamily: "'Instrument Serif', serif" }}
          >
            Aevum<sup className="text-xs">®</sup>
          </div>

          {/* Nav Links */}
          <div className="hidden md:flex items-center gap-8">
            {[
              { label: "Home", active: true },
              { label: "Agents", active: false },
              { label: "How It Works", active: false },
              { label: "About", active: false },
            ].map((link) => (
              <button
                key={link.label}
                className={`text-sm transition-colors cursor-pointer ${
                  link.active
                    ? "text-foreground"
                    : "text-muted-foreground hover:text-foreground"
                }`}
              >
                {link.label}
              </button>
            ))}
            <button
              onClick={scrollToPlanner}
              className="liquid-glass rounded-full px-6 py-2.5 text-sm text-foreground hover:scale-[1.03] transition-transform cursor-pointer"
            >
              Plan Your Week
            </button>
          </div>
        </nav>

        {/* ─── Hero Content ─── */}
        <div className="relative z-10 flex-1 flex flex-col items-center justify-center text-center px-6 py-[90px]">
          {/* H1 */}
          <h1
            className="animate-fade-rise text-5xl sm:text-7xl md:text-8xl leading-[0.95] font-normal max-w-7xl"
            style={{
              fontFamily: "'Instrument Serif', serif",
              letterSpacing: "-2.46px",
            }}
          >
            Where{" "}
            <em className="not-italic text-muted-foreground">intention</em>{" "}
            shapes the rhythm
            <br className="hidden sm:block" /> of your{" "}
            <em className="not-italic text-muted-foreground">week.</em>
          </h1>

          {/* Subtext */}
          <p className="animate-fade-rise-delay text-muted-foreground text-base sm:text-lg max-w-2xl mt-8 leading-relaxed">
            Three AI agents — each with sharp priorities — negotiate your
            goals, meetings, and fitness in real time. A supervisor resolves
            every conflict, so your week flows with purpose.
          </p>

          {/* CTA */}
          <button
            onClick={scrollToPlanner}
            className="animate-fade-rise-delay-2 liquid-glass rounded-full px-14 py-5 text-base text-foreground mt-12 hover:scale-[1.03] transition-transform cursor-pointer"
          >
            Plan Your Week
          </button>

          {/* Scroll indicator */}
          <div className="animate-fade-rise-delay-3 mt-16 opacity-40">
            <ChevronDown className="w-5 h-5 text-muted-foreground animate-bounce" />
          </div>
        </div>
      </section>

      {/* ═══════════════════════════════════════════════════════════
          FEATURE STRIP — bridge between hero and planner
          ═══════════════════════════════════════════════════════════ */}
      <section className="border-y border-border-subtle bg-surface/40">
        <div className="max-w-6xl mx-auto px-6 py-14 grid grid-cols-2 md:grid-cols-4 gap-8">
          {[
            {
              icon: Target,
              label: "Goals Agent",
              desc: "Deep-work scheduling",
              color: "text-goals",
            },
            {
              icon: Calendar,
              label: "Meetings Agent",
              desc: "Calendar protection",
              color: "text-meetings",
            },
            {
              icon: Dumbbell,
              label: "Fitness Agent",
              desc: "Workout optimization",
              color: "text-fitness",
            },
            {
              icon: Shield,
              label: "Supervisor",
              desc: "Conflict resolution",
              color: "text-supervisor",
            },
          ].map((feat) => (
            <div key={feat.label} className="text-center group">
              <div
                className={`w-12 h-12 rounded-2xl glass mx-auto mb-4 flex items-center justify-center group-hover:scale-105 transition-transform`}
              >
                <feat.icon className={`w-5 h-5 ${feat.color}`} />
              </div>
              <h3
                className="text-sm font-medium text-text-primary mb-1"
                style={{ fontFamily: "'Instrument Serif', serif" }}
              >
                {feat.label}
              </h3>
              <p className="text-xs text-text-muted">{feat.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ═══════════════════════════════════════════════════════════
          PLANNER — input panel + agent activity + weekly grid
          ═══════════════════════════════════════════════════════════ */}
      <div className="grid-bg">
        {/* Input Panel */}
        <section
          ref={plannerRef}
          id="planner"
          className="max-w-3xl mx-auto px-6 pt-20 pb-12"
        >
          {/* Section heading */}
          <div className="text-center mb-12 animate-fade-rise">
            <p className="text-xs uppercase tracking-[0.2em] text-text-muted mb-3">
              Configure
            </p>
            <h2
              className="text-3xl sm:text-4xl text-text-primary"
              style={{
                fontFamily: "'Instrument Serif', serif",
                letterSpacing: "-1px",
              }}
            >
              Shape your week
            </h2>
          </div>

          <InputPanel onSubmit={handleSubmit} isProcessing={isProcessing} />
        </section>

        {/* Agent Activity */}
        <AnimatePresence>
          {(isProcessing || hasResult) && (
            <motion.section
              ref={agentRef}
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5 }}
              className="max-w-5xl mx-auto px-6 py-12"
            >
              {/* Section heading */}
              <div className="text-center mb-10">
                <p className="text-xs uppercase tracking-[0.2em] text-text-muted mb-3">
                  Agent Activity
                </p>
                <h2
                  className="text-3xl sm:text-4xl text-text-primary mb-4"
                  style={{
                    fontFamily: "'Instrument Serif', serif",
                    letterSpacing: "-1px",
                  }}
                >
                  {hasResult ? "Plan complete" : "Agents at work"}
                </h2>

                {/* Phase indicator */}
                {currentPhase && isProcessing && (
                  <motion.div
                    key={currentPhase}
                    initial={{ opacity: 0, y: -8 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="inline-flex items-center gap-3 px-5 py-2.5 rounded-full liquid-glass text-sm text-text-secondary"
                  >
                    <div className="flex gap-1">
                      <div className="w-1.5 h-1.5 rounded-full bg-goals typing-dot" />
                      <div className="w-1.5 h-1.5 rounded-full bg-meetings typing-dot" />
                      <div className="w-1.5 h-1.5 rounded-full bg-fitness typing-dot" />
                    </div>
                    {currentPhase}
                  </motion.div>
                )}
              </div>

              {/* Agent grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-10">
                {(
                  [
                    "goals",
                    "meetings",
                    "fitness",
                    "supervisor",
                  ] as AgentType[]
                ).map((type) => (
                  <AgentCard key={type} agent={agents[type]} />
                ))}
              </div>

              {/* Negotiation Timeline */}
              <AgentTimeline
                events={timelineEvents}
                isVisible={timelineEvents.length > 0}
              />
            </motion.section>
          )}
        </AnimatePresence>

        {/* Weekly Schedule */}
        <section
          ref={scheduleRef}
          className="max-w-7xl mx-auto px-6 pb-16"
        >
          {hasResult && (
            <div className="text-center mb-10">
              <p className="text-xs uppercase tracking-[0.2em] text-text-muted mb-3">
                Result
              </p>
              <h2
                className="text-3xl sm:text-4xl text-text-primary"
                style={{
                  fontFamily: "'Instrument Serif', serif",
                  letterSpacing: "-1px",
                }}
              >
                Your week, resolved
              </h2>
            </div>
          )}
          <WeeklyGrid blocks={scheduleBlocks} isVisible={hasResult} />
        </section>
      </div>

      {/* ═══════════════════════════════════════════════════════════
          FOOTER
          ═══════════════════════════════════════════════════════════ */}
      <footer className="border-t border-border-subtle bg-surface/30">
        <div className="max-w-7xl mx-auto px-8 py-10 flex flex-col sm:flex-row items-center justify-between gap-6">
          <div
            className="text-2xl tracking-tight text-text-primary cursor-default select-none"
            style={{ fontFamily: "'Instrument Serif', serif" }}
          >
            Aevum<sup className="text-[8px]">®</sup>
          </div>

          <div className="flex items-center gap-6 text-xs text-text-muted">
            <span className="flex items-center gap-1.5">
              <Cpu className="w-3.5 h-3.5" />
              LangGraph
            </span>
            <span className="text-border-default">·</span>
            <span className="flex items-center gap-1.5">
              <Zap className="w-3.5 h-3.5" />
              Groq
            </span>
            <span className="text-border-default">·</span>
            <span className="flex items-center gap-1.5">
              <GitMerge className="w-3.5 h-3.5" />
              FastAPI
            </span>
            <span className="text-border-default">·</span>
            <span>Next.js</span>
          </div>

          <p className="text-xs text-text-muted">
            Multi-agent scheduling, designed with care.
          </p>
        </div>
      </footer>
    </>
  );
}
