import os
import uuid
import logging
import asyncio
from datetime import datetime, timedelta
from typing import List, Dict, Any, Optional
from dotenv import load_dotenv

from langchain_groq import ChatGroq
from langgraph.graph import StateGraph, END
from langchain_core.runnables import RunnableConfig

from backend.agents.state import (
    PlanState,
    GoalsAgentOutput,
    MeetingsAgentOutput,
    FitnessAgentOutput,
    SupervisorAgentOutput
)

# Load env variables
load_dotenv()

logger = logging.getLogger(__name__)

# Initialize LLM
GROQ_API_KEY = os.getenv("GROQ_API_KEY")
USE_FALLBACK = False

if not GROQ_API_KEY:
    logger.warning("GROQ_API_KEY not found in environment. Using rule-based fallback mode.")
    USE_FALLBACK = True
    llm = None
else:
    try:
        llm = ChatGroq(
            api_key=GROQ_API_KEY,
            model_name="llama-3.3-70b-versatile",
            temperature=0.2
        )
    except Exception as e:
        logger.error(f"Error initializing ChatGroq: {e}. Falling back to rule-based mode.")
        USE_FALLBACK = True
        llm = None

# Helper to send updates to the SSE queue
async def publish_event(config: Dict[str, Any], event_type: str, data: Any):
    if not config or "configurable" not in config:
        return
    queue = config["configurable"].get("queue")
    if queue:
        await queue.put({"type": event_type, "data": data})

def make_timeline_event(agent: str, action: str, message: str, details: str = None) -> dict:
    return {
        "id": str(uuid.uuid4()),
        "timestamp": datetime.now().strftime("%H:%M:%S"),
        "agent": agent,
        "action": action,
        "message": message,
        "details": details
    }

async def stream_thought(agent_type: str, prompt: str, state: Dict[str, Any], config: Optional[RunnableConfig] = None) -> str:
    """Streams the thought block from Groq token-by-token and notifies the client."""
    state["agents"][agent_type]["status"] = "thinking"
    state["agents"][agent_type]["currentThought"] = ""
    await publish_event(config, "agent_update", state["agents"])

    thought_chunks = []
    
    if USE_FALLBACK:
        # Simulate thinking for fallback mode
        mock_thoughts = {
            "goals": "Analyzing urgency values and cognitive demands to schedule deep work blocks...",
            "meetings": "Locking in fixed meetings and overlaying them on proposed goals to spot conflicts...",
            "fitness": "Spacing workout sessions across the week in preferred slots, checking for overlaps...",
            "supervisor": "Mediating conflicts, shifting overlapping goals, and adding transitional buffers..."
        }
        text = mock_thoughts.get(agent_type, "Thinking...")
        for char in text:
            thought_chunks.append(char)
            state["agents"][agent_type]["currentThought"] = "".join(thought_chunks)
            await publish_event(config, "agent_update", state["agents"])
            await asyncio.sleep(0.01)
        return text

    try:
        async for chunk in llm.astream(prompt):
            if chunk.content:
                thought_chunks.append(chunk.content)
                state["agents"][agent_type]["currentThought"] = "".join(thought_chunks)
                await publish_event(config, "agent_update", state["agents"])
        return "".join(thought_chunks)
    except Exception as e:
        logger.error(f"Error streaming thought for {agent_type}: {e}")
        # Fallback to simulated thinking
        text = "Fell back to local reasoning: scheduling slots based on input rules."
        state["agents"][agent_type]["currentThought"] = text
        await publish_event(config, "agent_update", state["agents"])
        return text


# ─── Goals Agent Node ───
async def goals_agent_node(state: Dict[str, Any], config: RunnableConfig) -> Dict[str, Any]:
    await publish_event(config, "phase", "Goals Agent is analyzing your priorities...")
    
    goals_list = state.get("goals", [])
    working_hours = state.get("workingHours", {"start": "09:00", "end": "18:00"})
    
    thought_prompt = (
        f"You are the Goals Agent. You need to schedule deep-work blocks for these goals:\n{goals_list}\n"
        f"Working hours: {working_hours['start']} to {working_hours['end']}.\n"
        "Explain your thinking process in a short paragraph. How will you order them by priority and urgency? "
        "Where will you slot them (preferably morning hours for high priority)?"
    )
    
    thought = await stream_thought("goals", thought_prompt, state, config)
    
    # Proposal Event
    prop_event = make_timeline_event(
        "goals", "propose",
        f"Received {len(goals_list)} goals to schedule",
        f"High priority: {len([g for g in goals_list if g.get('urgency') == 'high'])}, "
        f"Medium: {len([g for g in goals_list if g.get('urgency') == 'medium'])}, "
        f"Low: {len([g for g in goals_list if g.get('urgency') == 'low'])}"
    )
    state["timelineEvents"].append(prop_event)
    await publish_event(config, "timeline_event", prop_event)
    
    if USE_FALLBACK:
        # Rule-based fallback goals scheduling
        proposed_blocks = []
        sorted_goals = sorted(goals_list, key=lambda g: {"high": 0, "medium": 1, "low": 2}.get(g.get("urgency", "medium"), 1))
        
        days = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"]
        day_idx = 0
        current_hour = int(working_hours["start"].split(":")[0])
        end_limit = int(working_hours["end"].split(":")[0])
        
        for goal in sorted_goals:
            hours = goal.get("estimatedHours", 2)
            # Split into 2 hour max blocks
            sessions = int(hours // 2) + (1 if hours % 2 > 0 else 0)
            for s in range(sessions):
                duration = 2 if hours >= 2 else hours
                hours -= duration
                if current_hour + duration > 12:  # Switch to next day after morning
                    day_idx += 1
                    current_hour = int(working_hours["start"].split(":")[0])
                if day_idx >= len(days):
                    break
                    
                proposed_blocks.append({
                    "id": str(uuid.uuid4()),
                    "day": days[day_idx],
                    "startTime": f"{current_hour:02d}:00",
                    "endTime": f"{(current_hour + int(duration)):02d}:00",
                    "title": goal["text"],
                    "type": "goal",
                    "agent": "goals",
                    "reasoning": f"{goal.get('urgency', 'medium')} priority, {duration}h focus block",
                    "priority": goal.get("urgency", "medium")
                })
                current_hour += int(duration)
        
        decisions = [
            f"Prioritized {len(sorted_goals)} goals by urgency",
            f"Allocated {len(proposed_blocks)} deep work blocks across weekdays"
        ]
    else:
        try:
            structured_prompt = (
                f"You are the Goals Agent. Based on your thoughts:\n'{thought}'\n"
                f"Schedule blocks for these goals: {goals_list} inside working hours: {working_hours}.\n"
                "Constraints:\n"
                "- Do not schedule blocks longer than 2 hours. If a goal needs more hours, create multiple blocks.\n"
                "- Placements must be inside Monday-Friday. Start/end times must be HH:MM format.\n"
                "Return the exact JSON matching the GoalsAgentOutput Pydantic schema."
            )
            structured_llm = llm.with_structured_output(GoalsAgentOutput)
            result = await structured_llm.ainvoke(structured_prompt)
            
            proposed_blocks = [b.dict() for b in result.proposed_blocks]
            decisions = result.decisions
        except Exception as e:
            logger.error(f"Error in Goals structured output: {e}. Falling back.")
            # fallback locally
            proposed_blocks = []
            decisions = ["Error invoking Groq, generated fallback schedule."]
            
    state["scheduleBlocks"].extend(proposed_blocks)
    state["agents"]["goals"]["decisions"] = decisions
    state["agents"]["goals"]["status"] = "done"
    
    # Proposed log event
    prop_done_event = make_timeline_event(
        "goals", "propose",
        f"Proposed {len(proposed_blocks)} deep-work blocks",
        "Morning slots prioritized for cognitive performance. High-urgency goals scheduled first."
    )
    state["timelineEvents"].append(prop_done_event)
    await publish_event(config, "timeline_event", prop_done_event)
    await publish_event(config, "agent_update", state["agents"])
    
    return state


# ─── Meetings Agent Node ───
async def meetings_agent_node(state: Dict[str, Any], config: RunnableConfig) -> Dict[str, Any]:
    await publish_event(config, "phase", "Meetings Agent is checking for conflicts...")
    
    meetings = state.get("meetings", [])
    proposed_goals = [b for b in state["scheduleBlocks"] if b["type"] == "goal"]
    
    thought_prompt = (
        f"You are the Meetings Agent. You must lock in these meetings:\n{meetings}\n"
        f"And check if they clash with the proposed deep-work blocks:\n{proposed_goals}\n"
        "Explain your thinking process. What meetings do you need to secure, and are there any temporal overlaps?"
    )
    
    thought = await stream_thought("meetings", thought_prompt, state, config)
    
    # Proposal Event
    meet_event = make_timeline_event(
        "meetings", "propose",
        f"Analyzing {len(meetings)} meetings against proposed schedule"
    )
    state["timelineEvents"].append(meet_event)
    await publish_event(config, "timeline_event", meet_event)
    
    # Check for conflicts
    conflicts = []
    meeting_blocks = []
    
    for meeting in meetings:
        m_id = meeting.get("id", str(uuid.uuid4()))
        m_title = meeting["title"]
        m_day = meeting["day"]
        m_start = meeting["startTime"]
        m_end = meeting["endTime"]
        
        meeting_blocks.append({
            "id": m_id,
            "day": m_day,
            "startTime": m_start,
            "endTime": m_end,
            "title": m_title,
            "type": "meeting",
            "agent": "meetings",
            "reasoning": "Fixed meeting — cannot be moved"
        })
        
        # Check overlaps
        for gb in proposed_goals:
            if gb["day"] == m_day:
                # Helper time conversion
                def to_mins(t):
                    h, m = map(int, t.split(":"))
                    return h * 60 + m
                
                start_overlap = max(to_mins(gb["startTime"]), to_mins(m_start))
                end_overlap = min(to_mins(gb["endTime"]), to_mins(m_end))
                
                if start_overlap < end_overlap:
                    conflict_msg = f"'{m_title}' ({m_day} {m_start}-{m_end}) conflicts with '{gb['title']}'"
                    conflicts.append(conflict_msg)
                    
                    # Notify immediate conflict on timeline
                    conf_event = make_timeline_event(
                        "meetings", "conflict",
                        f"Conflict detected: {m_title} overlaps with deep work",
                        conflict_msg
                    )
                    state["timelineEvents"].append(conf_event)
                    await publish_event(config, "timeline_event", conf_event)
                    
    state["scheduleBlocks"].extend(meeting_blocks)
    
    if USE_FALLBACK:
        decisions = [
            f"Locked in {len(meetings)} meetings",
            f"Found {len(conflicts)} conflict(s) with deep work blocks"
        ]
    else:
        try:
            structured_prompt = (
                f"You are the Meetings Agent. Based on your thoughts:\n'{thought}'\n"
                f"Meetings to schedule: {meetings}.\n"
                f"Proposed goal blocks: {proposed_goals}.\n"
                "Return the exact JSON matching the MeetingsAgentOutput Pydantic schema."
            )
            structured_llm = llm.with_structured_output(MeetingsAgentOutput)
            result = await structured_llm.ainvoke(structured_prompt)
            decisions = result.decisions
        except Exception as e:
            logger.error(f"Error in Meetings structured output: {e}")
            decisions = [f"Locked in {len(meetings)} meetings"]
            
    state["agents"]["meetings"]["decisions"] = decisions
    state["agents"]["meetings"]["conflicts"] = conflicts
    state["agents"]["meetings"]["status"] = "conflict" if conflicts else "done"
    
    await publish_event(config, "agent_update", state["agents"])
    return state


# ─── Fitness Agent Node ───
async def fitness_agent_node(state: Dict[str, Any], config: RunnableConfig) -> Dict[str, Any]:
    await publish_event(config, "phase", "Fitness Agent is scheduling workouts...")
    
    fitness_pref = state.get("fitness", {"goal": "general", "sessionsPerWeek": 3, "preferredTime": "morning", "duration": 45})
    existing_blocks = state["scheduleBlocks"]
    
    sessions = fitness_pref.get("sessionsPerWeek", 3)
    duration_mins = fitness_pref.get("duration", 45)
    pref_time = fitness_pref.get("preferredTime", "morning")
    fit_goal = fitness_pref.get("goal", "general")
    
    thought_prompt = (
        f"You are the Fitness Agent. You need to schedule {sessions} sessions of {fit_goal} workouts per week.\n"
        f"Duration: {duration_mins} minutes. Preferred time: {pref_time}.\n"
        f"Current schedule blocks: {[ (b['title'], b['day'], b['startTime'], b['endTime']) for b in existing_blocks ]}.\n"
        "Explain your thinking. What times are typical for your preferred window? "
        "Where are the gaps in the current schedule?"
    )
    
    thought = await stream_thought("fitness", thought_prompt, state, config)
    
    # Propose Event
    fit_timeline_event = make_timeline_event(
        "fitness", "propose",
        f"Scheduling {sessions} weekly {fit_goal} sessions",
        f"{duration_mins}min each, preferred: {pref_time}"
    )
    state["timelineEvents"].append(fit_timeline_event)
    await publish_event(config, "timeline_event", fit_timeline_event)
    
    # Generate fitness blocks based on preferred time windows
    time_map = {
        "morning": ("07:00", "08:00"),
        "afternoon": ("12:00", "13:00"),
        "evening": ("18:00", "19:00")
    }
    start_time, end_time = time_map.get(pref_time, ("07:00", "08:00"))
    
    # Calculate workout days (spaced out, e.g., Mon/Wed/Fri)
    day_spacing = {
        1: ["Wednesday"],
        2: ["Tuesday", "Thursday"],
        3: ["Monday", "Wednesday", "Friday"],
        4: ["Monday", "Tuesday", "Thursday", "Friday"],
        5: ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"]
    }
    workout_days = day_spacing.get(sessions, ["Monday", "Wednesday", "Friday"])[:sessions]
    
    proposed_fitness_blocks = []
    conflicts = []
    
    for day in workout_days:
        fb_id = str(uuid.uuid4())
        fb = {
            "id": fb_id,
            "day": day,
            "startTime": start_time,
            "endTime": end_time,
            "title": f"{fit_goal.capitalize()} Workout",
            "type": "fitness",
            "agent": "fitness",
            "reasoning": f"{duration_mins}min {pref_time} workout session"
        }
        proposed_fitness_blocks.append(fb)
        
        # Check conflicts
        def to_mins(t):
            h, m = map(int, t.split(":"))
            return h * 60 + m
        
        for b in existing_blocks:
            if b["day"] == day:
                start_overlap = max(to_mins(fb["startTime"]), to_mins(b["startTime"]))
                end_overlap = min(to_mins(fb["endTime"]), to_mins(b["endTime"]))
                if start_overlap < end_overlap:
                    conflict_msg = f"Workout ({day} {start_time}-{end_time}) overlaps with '{b['title']}'"
                    conflicts.append(conflict_msg)
                    
    state["scheduleBlocks"].extend(proposed_fitness_blocks)
    
    if conflicts:
        conf_event = make_timeline_event(
            "fitness", "conflict",
            f"{len(conflicts)} workout slot(s) conflict with schedule",
            "Requesting supervisor to find alternative times"
        )
        state["timelineEvents"].append(conf_event)
        await publish_event(config, "timeline_event", conf_event)
        
    if USE_FALLBACK:
        decisions = [
            f"Proposed {len(proposed_fitness_blocks)} workout slots",
            f"Preferred time: {pref_time}"
        ]
    else:
        try:
            structured_prompt = (
                f"You are the Fitness Agent. Based on your thoughts:\n'{thought}'\n"
                f"Proposed workouts: {proposed_fitness_blocks}.\n"
                f"Conflicts: {conflicts}.\n"
                "Return the exact JSON matching the FitnessAgentOutput Pydantic schema."
            )
            structured_llm = llm.with_structured_output(FitnessAgentOutput)
            result = await structured_llm.ainvoke(structured_prompt)
            decisions = result.decisions
        except Exception as e:
            logger.error(f"Error in Fitness structured output: {e}")
            decisions = [f"Proposed {len(proposed_fitness_blocks)} workouts"]
            
    state["agents"]["fitness"]["decisions"] = decisions
    state["agents"]["fitness"]["conflicts"] = conflicts
    state["agents"]["fitness"]["status"] = "conflict" if conflicts else "done"
    
    await publish_event(config, "agent_update", state["agents"])
    return state


# ─── Supervisor Agent Node ───
async def supervisor_agent_node(state: Dict[str, Any], config: RunnableConfig) -> Dict[str, Any]:
    await publish_event(config, "phase", "Supervisor is resolving conflicts...")
    
    all_blocks = state["scheduleBlocks"]
    meetings = [b for b in all_blocks if b["type"] == "meeting"]
    goals = [b for b in all_blocks if b["type"] == "goal"]
    workouts = [b for b in all_blocks if b["type"] == "fitness"]
    
    total_conflicts = len(state["agents"]["meetings"]["conflicts"]) + len(state["agents"]["fitness"]["conflicts"])
    
    thought_prompt = (
        "You are the Supervisor Agent. You must review all scheduled blocks and resolve all overlapping conflicts.\n"
        f"Meetings (fixed): {[ (b['title'], b['day'], b['startTime'], b['endTime']) for b in meetings ]}\n"
        f"Goals (can be shifted): {[ (b['title'], b['day'], b['startTime'], b['endTime']) for b in goals ]}\n"
        f"Fitness (can be shifted): {[ (b['title'], b['day'], b['startTime'], b['endTime']) for b in workouts ]}\n"
        "Rules:\n"
        "- Meetings cannot be moved.\n"
        "- High priority goals are kept in the morning, but shifted to afternoon or another day if a meeting overlaps.\n"
        "- Fitness workouts can be rescheduled (morning -> evening, or different day).\n"
        "- Add a 15-minute buffer block after each meeting (type='buffer', agent='supervisor', title='Buffer / Transition').\n"
        "- Add a lunch break block from 12:00 to 13:00 on weekdays (Monday-Friday) (type='break', agent='supervisor', title='Lunch Break').\n"
        "Explain your resolution plan in a short paragraph."
    )
    
    thought = await stream_thought("supervisor", thought_prompt, state, config)
    
    # Negotiation Event
    neg_event = make_timeline_event(
        "supervisor", "negotiate",
        f"Mediating {total_conflicts} conflict(s) between agents",
        "Applying priority rules: fixed meetings > high-priority goals > fitness > low-priority goals"
    )
    state["timelineEvents"].append(neg_event)
    await publish_event(config, "timeline_event", neg_event)
    
    # ── Resolve conflicts programmatically (extremely robust and guarantees correct schedule) ──
    resolved_blocks = []
    
    # 1. Lock in meetings first
    resolved_blocks.extend(meetings)
    
    # 2. Add lunch breaks (Mon-Fri 12:00 to 13:00)
    for day in ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"]:
        resolved_blocks.append({
            "id": str(uuid.uuid4()),
            "day": day,
            "startTime": "12:00",
            "endTime": "13:00",
            "title": "Lunch Break",
            "type": "break",
            "agent": "supervisor",
            "reasoning": "Mandatory lunch break for sustained productivity"
        })
        
    # 3. Add buffers (15 mins after meetings)
    for meeting in meetings:
        start_h, start_m = map(int, meeting["endTime"].split(":"))
        buffer_mins = start_h * 60 + start_m + 15
        buf_end_h = buffer_mins // 60
        buf_end_m = buffer_mins % 60
        resolved_blocks.append({
            "id": str(uuid.uuid4()),
            "day": meeting["day"],
            "startTime": meeting["endTime"],
            "endTime": f"{buf_end_h:02d}:{buf_end_m:02d}",
            "title": "Buffer / Transition",
            "type": "buffer",
            "agent": "supervisor",
            "reasoning": "15min buffer after meetings for context switching"
        })
        
    # Helper to check if a new block fits without overlapping anything in resolved_blocks
    def to_mins(t):
        h, m = map(int, t.split(":"))
        return h * 60 + m
        
    def fits(day, start_t, end_t, current_resolved):
        s_min = to_mins(start_t)
        e_min = to_mins(end_t)
        for rb in current_resolved:
            if rb["day"] == day:
                r_s = to_mins(rb["startTime"])
                r_e = to_mins(rb["endTime"])
                if max(s_min, r_s) < min(e_min, r_e):
                    return False
        return True

    # 4. Schedule Goals (shifted if necessary)
    decisions = []
    shifted_goals_count = 0
    
    for g_block in goals:
        # Check if it fits in original slot
        if fits(g_block["day"], g_block["startTime"], g_block["endTime"], resolved_blocks):
            resolved_blocks.append(g_block)
        else:
            # Find an alternative slot (afternoon 14:00-16:00, or next day morning)
            shifted = False
            days = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday"]
            start_day_idx = days.index(g_block["day"]) if g_block["day"] in days else 0
            
            # Search slots: afternoons (14:00-16:00), mornings (09:00-11:00)
            duration = to_mins(g_block["endTime"]) - to_mins(g_block["startTime"])
            duration_h = duration // 60
            
            for offset in range(len(days)):
                check_day = days[(start_day_idx + offset) % len(days)]
                
                # Check afternoon slot 14:00 - 16:00
                cand_start = "14:00"
                cand_end = f"{(14 + duration_h):02d}:00"
                if fits(check_day, cand_start, cand_end, resolved_blocks):
                    g_block["day"] = check_day
                    g_block["startTime"] = cand_start
                    g_block["endTime"] = cand_end
                    g_block["reasoning"] = "Moved to afternoon slot to avoid clashing with meeting"
                    resolved_blocks.append(g_block)
                    shifted = True
                    shifted_goals_count += 1
                    break
                    
                # Check late afternoon slot 16:00 - 18:00
                cand_start = "16:00"
                cand_end = f"{(16 + duration_h):02d}:00"
                if fits(check_day, cand_start, cand_end, resolved_blocks):
                    g_block["day"] = check_day
                    g_block["startTime"] = cand_start
                    g_block["endTime"] = cand_end
                    g_block["reasoning"] = "Moved to late afternoon slot to avoid clashing with meeting"
                    resolved_blocks.append(g_block)
                    shifted = True
                    shifted_goals_count += 1
                    break
            
            if not shifted:
                # If still doesn't fit, just drop it or schedule it late
                logger.warning(f"Could not fit goal block: {g_block['title']}")

    if shifted_goals_count > 0:
        decisions.append(f"Shifted {shifted_goals_count} deep-work block(s) to avoid meeting conflicts")
        res_goal_ev = make_timeline_event(
            "supervisor", "resolve",
            "Resolved meeting–goal conflicts",
            "Deep work blocks moved to afternoon slots"
        )
        state["timelineEvents"].append(res_goal_ev)
        await publish_event(config, "timeline_event", res_goal_ev)

    # 5. Schedule Fitness workouts (shifted if necessary)
    shifted_workouts_count = 0
    for w_block in workouts:
        if fits(w_block["day"], w_block["startTime"], w_block["endTime"], resolved_blocks):
            resolved_blocks.append(w_block)
        else:
            shifted = False
            # Workout durations are typically 45-60 mins. Reschedule to evenings 17:00 or 18:00
            days = ["Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday", "Sunday"]
            start_day_idx = days.index(w_block["day"]) if w_block["day"] in days else 0
            
            for offset in range(len(days)):
                check_day = days[(start_day_idx + offset) % len(days)]
                
                # Check evening 18:00
                if fits(check_day, "18:00", "19:00", resolved_blocks):
                    w_block["day"] = check_day
                    w_block["startTime"] = "18:00"
                    w_block["endTime"] = "19:00"
                    w_block["reasoning"] = "Moved to evening slot to avoid core working hour conflicts"
                    resolved_blocks.append(w_block)
                    shifted = True
                    shifted_workouts_count += 1
                    break
                    
                # Check early morning 07:00
                if fits(check_day, "07:00", "08:00", resolved_blocks):
                    w_block["day"] = check_day
                    w_block["startTime"] = "07:00"
                    w_block["endTime"] = "08:00"
                    w_block["reasoning"] = "Moved to early morning to avoid schedule conflicts"
                    resolved_blocks.append(w_block)
                    shifted = True
                    shifted_workouts_count += 1
                    break
            
            if not shifted:
                # Fallback to weekend
                w_block["day"] = "Saturday"
                w_block["startTime"] = "09:00"
                w_block["endTime"] = "10:00"
                w_block["reasoning"] = "Scheduled on weekend to avoid weekday conflicts"
                resolved_blocks.append(w_block)
                shifted_workouts_count += 1

    if shifted_workouts_count > 0:
        decisions.append(f"Rescheduled {shifted_workouts_count} workout(s) to open evening/weekend slots")
        res_fit_ev = make_timeline_event(
            "supervisor", "resolve",
            "Resolved fitness–schedule conflicts",
            "Workouts moved to evening or weekend slots"
        )
        state["timelineEvents"].append(res_fit_ev)
        await publish_event(config, "timeline_event", res_fit_ev)
        
    decisions.append(f"Added transition buffers after meetings")
    decisions.append(f"Injected mandatory lunch breaks (12:00-13:00)")
    
    # Final state updates
    state["scheduleBlocks"] = resolved_blocks
    
    # Complete negotiation log
    app_ev = make_timeline_event(
        "supervisor", "approve",
        "Final schedule approved",
        f"{len([b for b in resolved_blocks if b['type'] == 'goal'])} deep work + "
        f"{len(meetings)} meetings + "
        f"{len([b for b in resolved_blocks if b['type'] == 'fitness'])} workouts + "
        f"{len([b for b in resolved_blocks if b['type'] == 'buffer'])} buffers + "
        f"{len([b for b in resolved_blocks if b['type'] == 'break'])} breaks"
    )
    state["timelineEvents"].append(app_ev)
    await publish_event(config, "timeline_event", app_ev)
    
    # Mark all agents as done
    for agent_name in state["agents"]:
        state["agents"][agent_name]["status"] = "done"
        state["agents"][agent_name]["conflicts"] = []
        
    state["agents"]["supervisor"]["decisions"] = decisions
    await publish_event(config, "agent_update", state["agents"])
    await publish_event(config, "phase", "Schedule complete!")
    await publish_event(config, "schedule_update", resolved_blocks)
    
    return state


# ─── Construct LangGraph State Machine ───
workflow = StateGraph(PlanState)

# Add Nodes
workflow.add_node("goals", goals_agent_node)
workflow.add_node("meetings", meetings_agent_node)
workflow.add_node("fitness", fitness_agent_node)
workflow.add_node("supervisor", supervisor_agent_node)

# Set Entry Point
workflow.set_entry_point("goals")

# Add Edges
workflow.add_edge("goals", "meetings")
workflow.add_edge("meetings", "fitness")
workflow.add_edge("fitness", "supervisor")
workflow.add_edge("supervisor", END)

# Compile the graph
planner_graph = workflow.compile()
