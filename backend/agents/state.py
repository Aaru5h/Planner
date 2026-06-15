from typing import List, Dict, Any, Optional, TypedDict
from pydantic import BaseModel, Field

# ─── Goals Agent Schemas ───
class GoalBlock(BaseModel):
    id: str = Field(description="Unique UUID for the block")
    day: str = Field(description="Day of the week (e.g. Monday, Tuesday, etc.)")
    startTime: str = Field(description="Start time of the block (HH:MM)")
    endTime: str = Field(description="End time of the block (HH:MM)")
    title: str = Field(description="Title of the goal/task block")
    type: str = Field("goal", description="Block type, always 'goal'")
    agent: str = Field("goals", description="Agent that scheduled it, always 'goals'")
    reasoning: str = Field(description="Brief reasoning for scheduling this block here")
    priority: str = Field(description="Priority of the goal: 'high', 'medium', or 'low'")

class GoalsAgentOutput(BaseModel):
    thought: str = Field(description="Your step-by-step reasoning/thinking process")
    decisions: List[str] = Field(description="Bullet points of decisions made (e.g. 'Prioritized X goals by urgency')")
    proposed_blocks: List[GoalBlock] = Field(description="List of proposed deep-work blocks")


# ─── Meetings Agent Schemas ───
class MeetingsAgentOutput(BaseModel):
    thought: str = Field(description="Your reasoning/thinking process as you check for conflicts")
    decisions: List[str] = Field(description="Bullet points of decisions made (e.g. 'Locked in X meetings into the schedule')")
    conflicts: List[str] = Field(description="Any detected conflicts between meetings and proposed goals (e.g. 'X conflicts with Y at 10:00')")


# ─── Fitness Agent Schemas ───
class FitnessBlock(BaseModel):
    id: str = Field(description="Unique UUID for the block")
    day: str = Field(description="Day of the week (e.g. Monday, Tuesday, etc.)")
    startTime: str = Field(description="Start time of the block (HH:MM)")
    endTime: str = Field(description="End time of the block (HH:MM)")
    title: str = Field(description="Title of the workout block")
    type: str = Field("fitness", description="Block type, always 'fitness'")
    agent: str = Field("fitness", description="Agent that scheduled it, always 'fitness'")
    reasoning: str = Field(description="Reasoning/details of the session (e.g. '45min morning cardio')")

class FitnessAgentOutput(BaseModel):
    thought: str = Field(description="Your reasoning/thinking process for scheduling workouts")
    decisions: List[str] = Field(description="Bullet points of decisions made (e.g. 'Proposed X workout slots in the morning')")
    conflicts: List[str] = Field(description="Any detected conflicts with goals or meetings (empty if none)")
    proposed_blocks: List[FitnessBlock] = Field(description="List of proposed workout blocks")


# ─── Supervisor Agent Schemas ───
class FinalScheduleBlock(BaseModel):
    id: str = Field(description="Unique UUID for the block")
    day: str = Field(description="Day of the week (e.g. Monday, Tuesday, etc.)")
    startTime: str = Field(description="Start time (HH:MM)")
    endTime: str = Field(description="End time (HH:MM)")
    title: str = Field(description="Title of the block")
    type: str = Field(description="Block type: 'goal', 'meeting', 'fitness', 'break', or 'buffer'")
    agent: str = Field(description="Agent responsible: 'goals', 'meetings', 'fitness', or 'supervisor'")
    reasoning: Optional[str] = Field(None, description="Reasoning or description for the block")
    priority: Optional[str] = Field(None, description="Priority if applicable ('high', 'medium', 'low')")

class SupervisorAgentOutput(BaseModel):
    thought: str = Field(description="Your reasoning/thinking process for mediating conflicts and final schedule approval")
    decisions: List[str] = Field(description="Bullet points of decisions made (e.g. 'Shifted X block to afternoon', 'Added lunch breaks')")
    resolved_blocks: List[FinalScheduleBlock] = Field(description="The finalized, resolved list of all schedule blocks")


# ─── Shared Whiteboard State ───
class PlanState(TypedDict):
    goals: List[Dict[str, Any]]
    meetings: List[Dict[str, Any]]
    fitness: Dict[str, Any]
    workingHours: Dict[str, Any]
    scheduleBlocks: List[Dict[str, Any]]
    timelineEvents: List[Dict[str, Any]]
    agents: Dict[str, Dict[str, Any]]
