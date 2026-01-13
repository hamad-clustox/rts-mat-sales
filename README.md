# AI Email Automation Assistant

An intelligent email management system that automates email categorization, response generation, and sending for RTS event management company.

## Features

- **Automatic Email Categorization** - AI-powered classification into 6 categories
- **Smart Response Generation** - Context-aware draft responses using OpenAI
- **Approval Workflow** - Human-in-the-loop review with approve/edit/reject options
- **Auto-Send Capability** - Automatic sending for high-confidence responses
- **Continuous Learning** - Improves from team feedback and corrections
- **Gmail Integration** - Seamless integration with Google Workspace
- **Metrics Dashboard** - Track performance, approval rates, and time saved

## Quick Start (POC Demo)

Get the POC running in minutes:

```bash
# Run the automated setup script
./scripts/poc-setup.sh

# Or follow the manual setup in docs/POC_SETUP.md
```

For complete setup instructions, see **[POC Setup Guide](docs/POC_SETUP.md)**.

## Documentation

📚 **Complete documentation is available in the [docs/](docs/) directory:**

- **[POC Setup Guide](docs/POC_SETUP.md)** - Complete installation and configuration
- **[User Guide](docs/USER_GUIDE.md)** - How to use the approval workflow
- **[API Documentation](docs/API_DOCUMENTATION.md)** - REST API reference
- **[Demo Accounts](docs/DEMO_ACCOUNTS.md)** - Test data and demo scenarios
- **[Troubleshooting Guide](docs/TROUBLESHOOTING.md)** - Common issues and solutions

## Prerequisites

- Node.js (v18 or higher)
- PostgreSQL (v14 or higher)
- Redis (v6 or higher)
- Gmail API credentials (see [setup guide](docs/POC_SETUP.md))
- OpenAI API key

## Installation

### Quick Setup

```bash
# Run automated setup
./scripts/poc-setup.sh
```

### Manual Setup

1. **Clone and install dependencies:**
   ```bash
   npm install
   cd client && npm install && cd ..
   ```

2. **Configure environment:**
   ```bash
   cp .env.poc .env
   # Edit .env with your API credentials
   ```

3. **Set up database:**
   ```bash
   # Create database
   psql -U postgres -c "CREATE DATABASE email_assistant_poc;"
   
   # Run migrations
   npm run migrate
   
   # Seed demo data
   npm run seed
   ```

4. **Start the application:**
   ```bash
   # Terminal 1: Start backend
   npm run dev
   
   # Terminal 2: Start frontend
   cd client && npm run dev
   ```

5. **Access the dashboard:**
   - Frontend: http://localhost:5173
   - Backend API: http://localhost:3000

For detailed instructions, see **[POC Setup Guide](docs/POC_SETUP.md)**.

## Available Scripts

```bash
npm run dev              # Start development server with hot reload
npm run build            # Build TypeScript project
npm start                # Run production server
npm run migrate          # Run database migrations
npm run migrate:rollback # Rollback last migration
npm run seed             # Seed demo data
```

## Development

### Backend Development

```bash
npm run dev
```

The backend server will start on `http://localhost:3000`.

### Frontend Development

```bash
cd client
npm run dev
```

The frontend will start on `http://localhost:5173`.

### Database Management

```bash
# Run migrations
npm run migrate

# Seed demo data
npm run seed

# Rollback migrations
npm run migrate:rollback
```

## Project Structure

```
src/
├── config/         # Configuration files
├── controllers/    # API endpoint controllers
│   ├── AuthController.ts       # OAuth authentication endpoints
│   └── WebhookController.ts    # Gmail push notification handlers
├── database/       # Database connection and migrations
├── models/         # TypeScript interfaces and data models
│   └── repositories/           # Database repositories
├── services/       # Business logic services
│   ├── GmailAuthService.ts              # OAuth 2.0 authentication
│   ├── GmailIntegrationService.ts       # Gmail API wrapper
│   └── GmailPushNotificationService.ts  # Push notifications
├── utils/          # Utility functions
├── app.ts          # Express application setup
└── server.ts       # Server entry point
```

## Gmail Integration Setup

1. Create a Google Cloud Project and enable Gmail API
2. Configure OAuth 2.0 credentials
3. Set up Cloud Pub/Sub for push notifications (optional)
4. Add credentials to `.env` file

For detailed setup instructions, see **[POC Setup Guide](docs/POC_SETUP.md)**.

## API Endpoints

For complete API documentation, see **[API Documentation](docs/API_DOCUMENTATION.md)**.

### Quick Reference

**Authentication:**
- `GET /auth/login` - Initiate Gmail OAuth flow
- `GET /auth/callback` - OAuth callback handler
- `GET /auth/status` - Check authentication status

**Drafts:**
- `GET /api/drafts` - Get pending drafts
- `POST /api/drafts/:id/approve` - Approve and send draft
- `PUT /api/drafts/:id/edit` - Edit and send draft
- `POST /api/drafts/:id/reject` - Reject draft
- `POST /api/drafts/bulk-approve` - Bulk approve drafts

**Metrics:**
- `GET /api/metrics` - Get performance metrics
- `GET /api/metrics/categories` - Get category performance

**Webhooks:**
- `POST /webhook/gmail` - Receive Gmail push notifications

## Demo Data

The POC includes pre-seeded demo data:
- 8 sample emails across all categories
- 4 pending draft responses
- 5 response templates
- Demo user with preferences

Run `npm run seed` to reset demo data. See **[Demo Accounts](docs/DEMO_ACCOUNTS.md)** for details.

## Usage

### Reviewing Drafts

1. Navigate to http://localhost:5173
2. View pending drafts in the dashboard
3. Click on a draft to review
4. Choose to approve, edit, or reject
5. System learns from your feedback

For detailed usage instructions, see **[User Guide](docs/USER_GUIDE.md)**.

### Monitoring Performance

1. Navigate to the Metrics dashboard
2. View approval rates by category
3. Track time saved and emails processed
4. Identify improvement opportunities

## Troubleshooting

Common issues and solutions:

- **Cannot connect to database** - Ensure PostgreSQL is running
- **Gmail OAuth fails** - Check credentials in Google Cloud Console
- **OpenAI API errors** - Verify API key and credits
- **Port already in use** - Kill the process or change port

For complete troubleshooting, see **[Troubleshooting Guide](docs/TROUBLESHOOTING.md)**.

## Architecture

```
┌─────────────────────────────────────────────────────────┐
│                     Gmail/Google Workspace               │
└────────────────────┬────────────────────────────────────┘
                     │ Gmail API (OAuth 2.0)
                     │
┌────────────────────▼────────────────────────────────────┐
│                   Backend (Node.js/Express)              │
│  - Email Processing & Categorization                     │
│  - Response Generation (OpenAI)                          │
│  - Learning Engine                                       │
│  - REST API                                              │
└────────────────────┬────────────────────────────────────┘
                     │
        ┌────────────┼────────────┐
        │            │            │
┌───────▼──────┐ ┌──▼─────────┐ ┌▼──────────────┐
│  PostgreSQL  │ │   Redis    │ │  Frontend     │
│  Database    │ │   Cache    │ │  (React)      │
└──────────────┘ └────────────┘ └───────────────┘
```

## Technology Stack

**Backend:**
- Node.js with TypeScript
- Express.js
- PostgreSQL
- Redis
- Gmail API
- OpenAI API

**Frontend:**
- React with TypeScript
- TailwindCSS
- Vite

## Support

- 📖 [Documentation](docs/)
- 🐛 [Troubleshooting Guide](docs/TROUBLESHOOTING.md)
- 💬 Contact the development team

## Contributing

This is a POC project for RTS event management. For questions or contributions, contact the development team.

## License

ISC
