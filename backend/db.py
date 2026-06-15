import os
import logging
from motor.motor_asyncio import AsyncIOMotorClient
from dotenv import load_dotenv

# Set up logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

# Load environment variables
load_dotenv()

MONGO_URI = os.getenv("MONGO_URI", "mongodb://localhost:27017")
DB_NAME = "week_planner"
PLANS_COLLECTION = "plans"

class DatabaseHelper:
    def __init__(self):
        self.client = None
        self.db = None
        self.plans = None

    def connect(self):
        if not self.client:
            logger.info(f"Connecting to MongoDB at {MONGO_URI}...")
            try:
                self.client = AsyncIOMotorClient(MONGO_URI)
                self.db = self.client[DB_NAME]
                self.plans = self.db[PLANS_COLLECTION]
                logger.info("Successfully connected to MongoDB.")
            except Exception as e:
                logger.error(f"Failed to connect to MongoDB: {e}")
                raise e

    def get_collection(self):
        if self.plans is None:
            self.connect()
        return self.plans

    async def save_plan(self, plan_id: str, plan_data: dict) -> bool:
        """Saves or updates a plan in MongoDB."""
        try:
            collection = self.get_collection()
            # Ensure the _id is set to the plan_id for easy lookup
            plan_data["_id"] = plan_id
            await collection.replace_one({"_id": plan_id}, plan_data, upsert=True)
            logger.info(f"Plan {plan_id} saved to MongoDB.")
            return True
        except Exception as e:
            logger.error(f"Error saving plan {plan_id}: {e}")
            return False

    async def get_plan(self, plan_id: str) -> dict:
        """Retrieves a plan from MongoDB by ID."""
        try:
            collection = self.get_collection()
            plan = await collection.find_one({"_id": plan_id})
            return plan
        except Exception as e:
            logger.error(f"Error retrieving plan {plan_id}: {e}")
            return None

# Singleton instance
db_helper = DatabaseHelper()
