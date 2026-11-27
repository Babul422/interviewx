# Multi-stage Dockerfile for InterviewX LiveKit Voice Agent Worker
FROM python:3.12-slim AS runner

WORKDIR /app

ENV PYTHONUNBUFFERED=1 \
    PYTHONDONTWRITEBYTECODE=1 \
    PIP_NO_CACHE_DIR=1

# Install runtime audio libraries
RUN apt-get update && apt-get install -y --no-install-recommends \
    build-essential \
    curl \
    ffmpeg \
    libasound2 \
    && rm -rf /var/lib/apt/lists/*

COPY pyproject.toml README.md ./
RUN pip install --upgrade pip setuptools wheel
RUN pip install .

COPY src/ ./src/

# Run non-root user
RUN useradd -m -u 1001 agentuser
USER agentuser

CMD ["python", "-m", "ai_interview_agent.main", "start"]

