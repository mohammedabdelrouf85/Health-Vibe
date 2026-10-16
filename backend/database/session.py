"""
Health Vibe AI - Managed Database Session & Connection Pool Manager
Supports PostgreSQL (Cloud SQL, RDS, Supabase) and SQLite (Local In-Memory / Testing).
"""

import os
from typing import Generator
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker, Session
from .models import Base

# Database Connection URL (configured via environment variable with production fallback)
DB_URL = os.getenv("DATABASE_URL", "sqlite:///./healthvibe.db")

# Engine configuration with resilient connection pooling
connect_args = {}
pool_kwargs = {}

if DB_URL.startswith("sqlite"):
    connect_args["check_same_thread"] = False
else:
    # Production PostgreSQL connection pool tuning
    pool_kwargs = {
        "pool_size": 10,
        "max_overflow": 20,
        "pool_pre_ping": True,
        "pool_recycle": 1800
    }

engine = create_engine(
    DB_URL,
    connect_args=connect_args,
    **pool_kwargs
)

SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)

def init_db():
    """Initializes schema and tables if they do not exist"""
    Base.metadata.create_all(bind=engine)

def get_db() -> Generator[Session, None, None]:
    """FastAPI Dependency for transactional database session management"""
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
