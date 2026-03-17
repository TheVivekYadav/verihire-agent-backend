import os

# Set required environment variables for tests before any agent modules are imported
os.environ.setdefault("AGENT_SECRET", "test-agent-secret")
