from fastapi import FastAPI

from app.routes import (
    agents,
    auth,
    chat,
    company,
    connections,
    documents,
    events,
    posts,
    topics,
)

# The interactive API docs stay off, because the app is reachable from the internet.
app = FastAPI(title="LAPS", docs_url=None, redoc_url=None, openapi_url=None)

for module in (auth, company, agents, documents, chat, connections, posts, events, topics):
    app.include_router(module.router)
