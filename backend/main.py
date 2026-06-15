import os
import json
import uuid
import logging
import asyncio
from datetime import datetime
from typing import List, Dict, Any, Optional
from fastapi import FastAPI, HTTPException, Request
from fastapi.responses import StreamingResponse
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from dotenv import load_dotenv

from backend.db import db_helper
from backend.agents.workflow import planner_graph

# Setup logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

# Load environment
load_dotenv()

app = FastAPI(title="Aevum Weekly Planner Backend")

# Configure CORS to allow access from Next.js frontend
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # In production, specify the exact origin
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Initialize MongoDB on startup
@app.on_event("startup")
def startup_event():
    try:
        db_helper.connect()
    except Exception as e:
        logger.error(f"Startup error: could not connect to database: {e}")

# ─── Pydantic Input Schemas ───
class GoalInput(BaseModel):
    id: str
    text: str
    urgency: str
    estimatedHours: float

class MeetingInput(BaseModel):
    id: str
    title: str
    day: str
    startTime: str
    endTime: str

class FitnessInput(BaseModel):
    goal: str
    sessionsPerWeek: int
    preferredTime: str
    duration: int

class WorkingHoursInput(BaseModel):
    start: str
    end: str

class UserPlanningInput(BaseModel):
    goals: List[GoalInput]
    meetings: List[MeetingInput]
    fitness: FitnessInput
    workingHours: WorkingHoursInput

# ─── GET Saved Plan Endpoint ───
@app.get("/api/plan/{plan_id}")
async def get_saved_plan(plan_id: str):
    logger.info(f"Retrieving plan {plan_id}...")
    plan = await db_helper.get_plan(plan_id)
    if not plan:
        raise HTTPException(status_code=404, detail="Plan not found")
    # MongoDB returns _id, convert it back or strip it
    if "_id" in plan:
        plan["id"] = plan.pop("_id")
    return plan

# ─── POST Plan Generation (SSE Stream) ───
@app.post("/api/plan")
async def generate_plan(payload: UserPlanningInput):
    logger.info("Received plan generation request...")
    
    plan_id = str(uuid.uuid4())
    queue = asyncio.Queue()
    
    # Initialize state
    initial_state = {
        "goals": [g.dict() for g in payload.goals],
        "meetings": [m.dict() for m in payload.meetings],
        "fitness": payload.fitness.dict(),
        "workingHours": payload.workingHours.dict(),
        "scheduleBlocks": [],
        "timelineEvents": [],
        "agents": {
            "goals": {"type": "goals", "status": "idle", "currentThought": "", "decisions": [], "conflicts": []},
            "meetings": {"type": "meetings", "status": "idle", "currentThought": "", "decisions": [], "conflicts": []},
            "fitness": {"type": "fitness", "status": "idle", "currentThought": "", "decisions": [], "conflicts": []},
            "supervisor": {"type": "supervisor", "status": "idle", "currentThought": "", "decisions": [], "conflicts": []},
        }
    }
    
    async def event_generator():
        # Yield the plan ID first
        yield f"data: {json.dumps({'type': 'plan_id', 'data': plan_id})}\n\n"
        
        # Configure the LangGraph run with the queue to stream updates
        config = {"configurable": {"queue": queue}}
        
        # Run graph in the background
        graph_task = asyncio.create_task(planner_graph.ainvoke(initial_state, config))
        
        # Stream events from queue to HTTP response
        while not graph_task.done() or not queue.empty():
            try:
                # Wait for an event with a timeout
                event = await asyncio.wait_for(queue.get(), timeout=0.1)
                yield f"data: {json.dumps(event)}\n\n"
                queue.task_done()
            except asyncio.TimeoutError:
                # Keep-alive ping
                yield ": ping\n\n"
                continue
            except Exception as e:
                logger.error(f"Error streaming from queue: {e}")
                break
                
        # Retrieve final result and save to MongoDB
        try:
            final_state = await graph_task
            # Save to MongoDB
            saved_data = {
                "workingHours": payload.workingHours.dict(),
                "goals": [g.dict() for g in payload.goals],
                "meetings": [m.dict() for m in payload.meetings],
                "fitness": payload.fitness.dict(),
                "scheduleBlocks": final_state.get("scheduleBlocks", []),
                "timelineEvents": final_state.get("timelineEvents", []),
                "agents": final_state.get("agents", {}),
                "createdAt": datetime.now().isoformat()
            }
            
            await db_helper.save_plan(plan_id, saved_data)
            logger.info(f"Plan {plan_id} successfully saved to DB.")
        except Exception as e:
            logger.error(f"Failed to retrieve/save final state: {e}")
            yield f"data: {json.dumps({'type': 'error', 'data': str(e)})}\n\n"
            
    return StreamingResponse(event_generator(), media_type="text/event-stream")

if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=True)
