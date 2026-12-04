from fastapi import FastAPI

from app.database import check_database

app = FastAPI(
    title="RepoWaypoint API",
    description="AI-powered repository intelligence platform",
    version="0.1.0"
)


@app.get("/api/health")
def health_check():
    check_database()

    return {
        "status": "ok",
        "service": "RepoWaypoint",
        "version": "0.1.0",
        "database": "connected"
    }