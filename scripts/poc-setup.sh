#!/bin/bash

# POC Quick Setup Script
# This script automates the initial setup of the POC environment

set -e

echo "=========================================="
echo "AI Email Automation Assistant - POC Setup"
echo "=========================================="
echo ""

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Check if .env file exists
if [ -f .env ]; then
    echo -e "${YELLOW}Warning: .env file already exists${NC}"
    read -p "Do you want to overwrite it with POC configuration? (y/n) " -n 1 -r
    echo
    if [[ ! $REPLY =~ ^[Yy]$ ]]; then
        echo "Keeping existing .env file"
    else
        cp .env.poc .env
        echo -e "${GREEN}✓${NC} Copied .env.poc to .env"
    fi
else
    cp .env.poc .env
    echo -e "${GREEN}✓${NC} Created .env file from template"
fi

# Check Node.js installation
echo ""
echo "Checking prerequisites..."
if ! command -v node &> /dev/null; then
    echo -e "${RED}✗${NC} Node.js is not installed"
    echo "Please install Node.js v18 or higher from https://nodejs.org/"
    exit 1
fi
echo -e "${GREEN}✓${NC} Node.js $(node --version) found"

# Check PostgreSQL installation
if ! command -v psql &> /dev/null; then
    echo -e "${YELLOW}!${NC} PostgreSQL client not found in PATH"
    echo "Please ensure PostgreSQL is installed and running"
else
    echo -e "${GREEN}✓${NC} PostgreSQL client found"
fi

# Check Redis installation
if ! command -v redis-cli &> /dev/null; then
    echo -e "${YELLOW}!${NC} Redis client not found in PATH"
    echo "Please ensure Redis is installed and running"
else
    echo -e "${GREEN}✓${NC} Redis client found"
fi

# Install backend dependencies
echo ""
echo "Installing backend dependencies..."
npm install
echo -e "${GREEN}✓${NC} Backend dependencies installed"

# Install frontend dependencies
echo ""
echo "Installing frontend dependencies..."
cd client
npm install
cd ..
echo -e "${GREEN}✓${NC} Frontend dependencies installed"

# Prompt for database setup
echo ""
echo "=========================================="
echo "Database Setup"
echo "=========================================="
echo ""
echo "The POC requires a PostgreSQL database named 'email_assistant_poc'"
echo ""
read -p "Do you want to create the database now? (y/n) " -n 1 -r
echo
if [[ $REPLY =~ ^[Yy]$ ]]; then
    read -p "Enter PostgreSQL username (default: postgres): " DB_USER
    DB_USER=${DB_USER:-postgres}
    
    echo "Creating database..."
    psql -U "$DB_USER" -c "CREATE DATABASE email_assistant_poc;" 2>/dev/null || echo "Database may already exist"
    echo -e "${GREEN}✓${NC} Database setup complete"
fi

# Run migrations
echo ""
read -p "Do you want to run database migrations now? (y/n) " -n 1 -r
echo
if [[ $REPLY =~ ^[Yy]$ ]]; then
    echo "Running migrations..."
    npm run migrate
    echo -e "${GREEN}✓${NC} Migrations complete"
fi

# Seed demo data
echo ""
read -p "Do you want to seed demo data now? (y/n) " -n 1 -r
echo
if [[ $REPLY =~ ^[Yy]$ ]]; then
    echo "Seeding demo data..."
    npm run seed
    echo -e "${GREEN}✓${NC} Demo data seeded"
fi

# Configuration reminder
echo ""
echo "=========================================="
echo "Configuration Required"
echo "=========================================="
echo ""
echo -e "${YELLOW}Important:${NC} You need to configure the following in your .env file:"
echo ""
echo "1. Gmail API Credentials:"
echo "   - GMAIL_CLIENT_ID"
echo "   - GMAIL_CLIENT_SECRET"
echo "   See docs/POC_SETUP.md for instructions"
echo ""
echo "2. OpenAI API Key:"
echo "   - OPENAI_API_KEY"
echo "   Get your key from https://platform.openai.com/"
echo ""
echo "3. Database Password (if different from default):"
echo "   - DB_PASSWORD"
echo ""

# Next steps
echo ""
echo "=========================================="
echo "Next Steps"
echo "=========================================="
echo ""
echo "1. Edit .env file with your API credentials"
echo "2. Follow the complete setup guide: docs/POC_SETUP.md"
echo "3. Start the backend: npm run dev"
echo "4. Start the frontend: cd client && npm run dev"
echo "5. Access the dashboard at http://localhost:5173"
echo ""
echo -e "${GREEN}Setup script completed!${NC}"
echo ""
