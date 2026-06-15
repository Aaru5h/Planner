"use client";

import { motion } from "framer-motion";
import {
  Target,
  Calendar,
  Dumbbell,
  Shield,
  Brain,
  CheckCircle2,
  AlertTriangle,
  ArrowRightLeft,
} from "lucide-react";

export type AgentType = "goals" | "meetings" | "fitness" | "supervisor";
export type AgentStatus = "idle" | "thinking" | "negotiating" | "done" | "conflict";

export interface AgentState {
  type: AgentType;
  status: AgentStatus;
  currentThought: string;
  decisions: string[];
  conflicts: string[];
}

interface AgentCardProps {
  agent: AgentState;
}

const AGENT_CONFIG: Record<
  AgentType,
  {
    name: string;
    icon: typeof Target;
    color: string;
    bgColor: string;
    glowClass: string;
    description: string;
  }
> = {
  goals: {
    name: "Goals Agent",
    icon: Target,
    color: "text-goals",
    bgColor: "bg-goals",
    glowClass: "glow-goals",
    description: "Prioritizing deep work blocks",
  },
  meetings: {
    name: "Meetings Agent",
    icon: Calendar,
    color: "text-meetings",
    bgColor: "bg-meetings",
    glowClass: "glow-meetings",
    description: "Protecting calendar boundaries",
  },
  fitness: {
    name: "Fitness Agent",
    icon: Dumbbell,
    color: "text-fitness",
    bgColor: "bg-fitness",
    glowClass: "glow-fitness",
    description: "Optimizing workout slots",
  },
  supervisor: {
    name: "Supervisor",
    icon: Shield,
    color: "text-supervisor",
    bgColor: "bg-supervisor",
    glowClass: "glow-supervisor",
    description: "Resolving conflicts",
  },
};

const STATUS_DISPLAY: Record<
  AgentStatus,
  { label: string; icon: typeof Brain; color: string }
> = {
  idle: { label: "Standing by", icon: Brain, color: "text-text-muted" },
  thinking: { label: "Analyzing", icon: Brain, color: "text-blue-400" },
  negotiating: {
    label: "Negotiating",
    icon: ArrowRightLeft,
    color: "text-yellow-400",
  },
  done: { label: "Complete", icon: CheckCircle2, color: "text-emerald-400" },
  conflict: {
    label: "Conflict detected",
    icon: AlertTriangle,
    color: "text-red-400",
  },
};

export default function AgentCard({ agent }: AgentCardProps) {
  const config = AGENT_CONFIG[agent.type];
  const status = STATUS_DISPLAY[agent.status];
  const Icon = config.icon;
  const StatusIcon = status.icon;
  const isActive =
    agent.status === "thinking" || agent.status === "negotiating";

  return (
    <motion.div
      layout
      className={`glass-elevated rounded-2xl overflow-hidden transition-all duration-500 ${
        isActive ? config.glowClass : ""
      }`}
    >
      {/* Header */}
      <div className="px-5 py-4 flex items-center gap-3">
        <div
          className={`w-10 h-10 rounded-xl ${
            isActive ? config.bgColor : "bg-white/5"
          } flex items-center justify-center transition-colors duration-500`}
        >
          <Icon
            className={`w-5 h-5 ${
              isActive ? "text-white" : config.color
            } transition-colors duration-500`}
          />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <h3
              className={`text-sm font-semibold ${
                isActive ? "text-text-primary" : "text-text-secondary"
              } transition-colors`}
            >
              {config.name}
            </h3>
            {isActive && (
              <motion.div
                initial={{ scale: 0 }}
                animate={{ scale: 1 }}
                className={`w-2 h-2 rounded-full ${config.bgColor} animate-agent-pulse`}
              />
            )}
          </div>
          <p className="text-xs text-text-muted truncate">
            {config.description}
          </p>
        </div>
        <div className={`flex items-center gap-1.5 ${status.color}`}>
          <StatusIcon className="w-3.5 h-3.5" />
          <span className="text-xs font-medium">{status.label}</span>
        </div>
      </div>

      {/* Thinking / Decision Stream */}
      {(isActive || agent.status === "done" || agent.status === "conflict") && (
        <motion.div
          initial={{ height: 0, opacity: 0 }}
          animate={{ height: "auto", opacity: 1 }}
          transition={{ duration: 0.3 }}
          className="border-t border-border-subtle"
        >
          {/* Current thought */}
          {isActive && agent.currentThought && (
            <div className="px-5 py-3 border-b border-border-subtle">
              <div className="flex items-start gap-2">
                <Brain className={`w-3.5 h-3.5 mt-0.5 ${config.color} flex-shrink-0`} />
                <div>
                  <span className="text-xs text-text-muted block mb-0.5">
                    Thinking...
                  </span>
                  <p className="text-sm text-text-secondary leading-relaxed">
                    {agent.currentThought}
                    {isActive && (
                      <motion.span
                        animate={{ opacity: [1, 0] }}
                        transition={{ repeat: Infinity, duration: 0.8 }}
                        className={config.color}
                      >
                        ▍
                      </motion.span>
                    )}
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Decisions */}
          {agent.decisions.length > 0 && (
            <div className="px-5 py-3 space-y-2">
              {agent.decisions.map((decision, i) => (
                <motion.div
                  key={i}
                  initial={{ opacity: 0, x: -8 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ delay: i * 0.1 }}
                  className="flex items-start gap-2"
                >
                  <CheckCircle2
                    className={`w-3.5 h-3.5 mt-0.5 ${config.color} flex-shrink-0`}
                  />
                  <span className="text-xs text-text-secondary leading-relaxed">
                    {decision}
                  </span>
                </motion.div>
              ))}
            </div>
          )}

          {/* Conflicts */}
          {agent.conflicts.length > 0 && (
            <div className="px-5 py-3 bg-red-500/5 border-t border-red-500/10 space-y-2">
              {agent.conflicts.map((conflict, i) => (
                <motion.div
                  key={i}
                  initial={{ opacity: 0, x: -8 }}
                  animate={{ opacity: 1, x: 0 }}
                  className="flex items-start gap-2"
                >
                  <AlertTriangle className="w-3.5 h-3.5 mt-0.5 text-red-400 flex-shrink-0" />
                  <span className="text-xs text-red-300/80 leading-relaxed">
                    {conflict}
                  </span>
                </motion.div>
              ))}
            </div>
          )}
        </motion.div>
      )}
    </motion.div>
  );
}
