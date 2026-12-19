from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from config import settings
from routes.auth import router as auth_router
from routes.dashboard import router as dashboard_router
from routes.insights import router as insights_router
from routes.pursuits import router as pursuits_router
from routes.repository import router as repository_router
from routes.routines import router as routines_router

app = FastAPI(title="SELF API")

# Allow the frontend to access the backend
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins,
    allow_methods=["GET", "POST", "PUT", "PATCH", "DELETE"],
    allow_headers=["*"],
)

app.include_router(auth_router)
app.include_router(dashboard_router)
app.include_router(insights_router)
app.include_router(pursuits_router)
app.include_router(repository_router)
app.include_router(routines_router)


@app.get("/api/v1/hello")
def hello():
    return {"message": "Hello from SELF API!"}
