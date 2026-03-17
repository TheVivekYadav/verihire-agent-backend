# VeriHire Backend

This is the backend repository for **VeriHire**, comprising multiple services to handle authentication, profile management, and AI agents.

## 📂 Repository Structure

- **`core/`**: The main Express.js backend handling API requests, authentication, and database interactions.
- **`vivek/`**: Contains Python-based AI agents (Profile Agent, Interview Agent).
- **`logs/`**: Directory for application logs.

## 🚀 Getting Started

For detailed setup instructions, please refer to the **[Setup Guide](core/SETUP_GUIDE.md)**.

### Quick Summary

1. **Prerequisites**:
   - Node.js & npm
   - Python 3.11+
   - Neo4j Database
   - LiveKit Account
   - Clerk Account

2. **Running the Core Backend**:
   ```bash
   cd core
   npm run dev
   ```

3. **Running the AI Agents**:
   ```bash
   # Ensure virtual environment is active
   source vivek/venv/bin/activate
   python vivek/main.py
   ```

## 🛠️ Scripts

- `start-all.sh`: Starts all services (Core + Agents).
- `stop-all.sh`: Stops all running services.
- `neo4j.sh`: Helper script to manage the Neo4j Docker container.
