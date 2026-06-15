"use client";

import { motion, AnimatePresence } from "framer-motion";
import {
  Target,
  Calendar,
  Dumbbell,
  Shield,
  ArrowRight,
  GitMerge,
  AlertTriangle,
  CheckCircle2,
  Zap,
} from "lucide-react";
import type { AgentType } from "./AgentCard";

export interface TimelineEvent {
  id: string;
  timestamp: string;
  agent: AgentType;
  action: "propose" | "conflict" | "resolve" | "approve" | "negotiate";
  message: string;
  details?: string;
}

interface AgentTimelineProps {
  events: TimelineEvent[];
  isVisible: boolean;
}

const AGENT_ICON: Record<AgentType, typeof Target> = {
  goals: Target,
  meetings: Calendar,
  fitness: Dumbbell,
  supervisor: Shield,
};

const AGENT_COLOR: Record<AgentType, string> = {
  goals: "text-goals",
  meetings: "text-meetings",
  fitness: "text-fitness",
  supervisor: "text-supervisor",
};

const AGENT_BG: Record<AgentType, string> = {
  goals: "bg-goals",
  meetings: "bg-meetings",
  fitness: "bg-fitness",
  supervisor: "bg-supervisor",
};

const ACTION_ICON: Record<TimelineEvent["action"], typeof ArrowRight> = {
  propose: ArrowRight,
  conflict: AlertTriangle,
  resolve: GitMerge,
  approve: CheckCircle2,
  negotiate: Zap,
};

const ACTION_LABEL: Record<TimelineEvent["action"], string> = {
  propose: "Proposed",
  conflict: "Conflict",
  resolve: "Resolved",
  approve: "Approved",
  negotiate: "Negotiating",
};

export default function AgentTimeline({
  events,
  isVisible,
}: AgentTimelineProps) {
  if (!isVisible || events.length === 0) return null;

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.4 }}
      className="glass-elevated rounded-2xl overflow-hidden"
    >
      <div className="px-6 py-4 border-b border-border-subtle">
        <h2 className="text-lg font-semibold text-text-primary flex items-center gap-2">
          <GitMerge className="w-5 h-5 text-supervisor" />
          Agent Negotiation Log
        </h2>
        <p className="text-xs text-text-muted mt-0.5">
          Real-time decisions and conflict resolution
        </p>
      </div>

      <div className="p-6 timeline-line">
        <div className="space-y-4 relative">
          <AnimatePresence>
            {events.map((event, i) => {
              const AgentIcon = AGENT_ICON[event.agent];
              const ActionIcon = ACTION_ICON[event.action];

              return (
                <motion.div
                  key={event.id}
                  initial={{ opacity: 0, x: -12 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: i * 0.05, duration: 0.3 }}
                  className="flex gap-4 relative"
                >
                  {/* Dot */}
                  <div
                    className={`w-8 h-8 rounded-full ${AGENT_BG[event.agent]}/20 border-2 ${
                      event.action === "conflict"
                        ? "border-red-400/50"
                        : event.action === "resolve"
                        ? "border-emerald-400/50"
                        : `border-${event.agent}/30`
                    } flex items-center justify-center flex-shrink-0 z-10 bg-surface`}
                  >
                    <AgentIcon
                      className={`w-3.5 h-3.5 ${AGENT_COLOR[event.agent]}`}
                    />
                  </div>

                  {/* Content */}
                  <div className="flex-1 pb-2">
                    <div className="flex items-center gap-2 mb-1">
                      <span
                        className={`text-xs font-semibold ${AGENT_COLOR[event.agent]}`}
                      >
                        {event.agent.charAt(0).toUpperCase() +
                          event.agent.slice(1)}{" "}
                        Agent
                      </span>
                      <div
                        className={`flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium ${
                          event.action === "conflict"
                            ? "bg-red-400/10 text-red-400"
                            : event.action === "resolve"
                            ? "bg-emerald-400/10 text-emerald-400"
                            : event.action === "approve"
                            ? "bg-emerald-400/10 text-emerald-400"
                            : "bg-white/5 text-text-muted"
                        }`}
                      >
                        <ActionIcon className="w-2.5 h-2.5" />
                        {ACTION_LABEL[event.action]}
                      </div>
                      <span className="text-[10px] text-text-muted font-mono ml-auto">
                        {event.timestamp}
                      </span>
                    </div>
                    <p className="text-sm text-text-secondary leading-relaxed">
                      {event.message}
                    </p>
                    {event.details && (
                      <p className="text-xs text-text-muted mt-1 leading-relaxed bg-surface/50 rounded-lg px-3 py-2">
                        {event.details}
                      </p>
                    )}
                  </div>
                </motion.div>
              );
            })}
          </AnimatePresence>
        </div>
      </div>
    </motion.div>
  );
}
