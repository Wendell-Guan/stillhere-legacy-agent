import os
from pymongo import MongoClient
from dotenv import load_dotenv

load_dotenv()
mongo_uri = os.environ.get("MONGODB_URI")
if not mongo_uri:
    print("MONGODB_URI not found in env")
    exit(1)

def check_db():
    client = MongoClient(mongo_uri)
    db = client.get_database("stillhere")
    
    print("\n--- Collections ---")
    collections = db.list_collection_names()
    print(collections)
    
    for coll_name in ["journal_entries", "agent_proposals", "audit_events", "voice_artifacts", "routines", "contacts"]:
        if coll_name in collections:
            count = db[coll_name].count_documents({})
            print(f"\n--- {coll_name} (Count: {count}) ---")
            cursor = db[coll_name].find().sort("_id", -1).limit(3)
            for doc in cursor:
                print({k: str(v) if k == "_id" else v for k, v in doc.items()})

if __name__ == "__main__":
    check_db()