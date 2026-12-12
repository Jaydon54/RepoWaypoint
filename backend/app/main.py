from contextlib import asynccontextmanager

from fastapi import FastAPI

from app.database import Base, engine, check_database
from app import models
from app.api import auth, admin
from app.api.reports import router as reports_router


@asynccontextmanager
async def lifespan(app: FastAPI):
    Base.metadata.create_all(bind=engine)
    yield


app = FastAPI(
    title="RepoWaypoint API",
    description="AI-powered repository intelligence platform",
    version="0.1.0",
    lifespan=lifespan
)


app.include_router(auth.router)
app.include_router(admin.router)
app.include_router(reports_router)


@app.get("/api/health")
def health_check():
    check_database()

    return {
        "status": "ok",
        "service": "RepoWaypoint",
        "version": "0.1.0",
        "database": "connected"
    }