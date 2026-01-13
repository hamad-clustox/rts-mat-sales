# Documentation Index

Welcome to the AI Email Automation Assistant documentation. This directory contains all the documentation needed to set up, use, and troubleshoot the POC system.

## Quick Start

New to the system? Start here:

1. **[Quick Start Guide](./QUICK_START.md)** - Get running in 5 minutes! ⚡
2. **[POC Setup Guide](./POC_SETUP.md)** - Complete setup instructions
3. **[Demo Accounts](./DEMO_ACCOUNTS.md)** - Information about demo data and test accounts
4. **[User Guide](./USER_GUIDE.md)** - How to use the approval workflow

## Documentation Files

### Setup and Configuration

- **[QUICK_START.md](./QUICK_START.md)** ⚡
  - 5-minute setup guide
  - Quick test workflows
  - Common troubleshooting
  - Perfect for first-time users

- **[POC_SETUP.md](./POC_SETUP.md)**
  - Prerequisites and installation
  - Google Cloud and Gmail API setup
  - OpenAI API configuration
  - Database setup and migrations
  - Running the application
  - Verification checklist

### User Documentation

- **[USER_GUIDE.md](./USER_GUIDE.md)**
  - Dashboard overview
  - Reviewing and managing drafts
  - Understanding email categories
  - Metrics and analytics
  - Best practices
  - Keyboard shortcuts

- **[DEMO_ACCOUNTS.md](./DEMO_ACCOUNTS.md)**
  - Demo user account details
  - Pre-seeded test scenarios
  - Response templates
  - Testing workflows
  - Resetting demo data

### Technical Documentation

- **[API_DOCUMENTATION.md](./API_DOCUMENTATION.md)**
  - REST API endpoints
  - Authentication
  - Request/response formats
  - Error handling
  - Rate limiting
  - SDK examples

### Support Documentation

- **[TROUBLESHOOTING.md](./TROUBLESHOOTING.md)**
  - Common issues and solutions
  - Installation problems
  - Database issues
  - API errors
  - Performance troubleshooting
  - Debugging tips

## Documentation by Role

### For Developers

1. Start with [POC_SETUP.md](./POC_SETUP.md) for environment setup
2. Review [API_DOCUMENTATION.md](./API_DOCUMENTATION.md) for integration
3. Use [TROUBLESHOOTING.md](./TROUBLESHOOTING.md) when issues arise

### For End Users

1. Read [USER_GUIDE.md](./USER_GUIDE.md) to learn the interface
2. Reference [DEMO_ACCOUNTS.md](./DEMO_ACCOUNTS.md) for test data
3. Check [TROUBLESHOOTING.md](./TROUBLESHOOTING.md) for common issues

### For Administrators

1. Follow [POC_SETUP.md](./POC_SETUP.md) for deployment
2. Review [DEMO_ACCOUNTS.md](./DEMO_ACCOUNTS.md) for user management
3. Monitor using [TROUBLESHOOTING.md](./TROUBLESHOOTING.md) guidelines

## Common Tasks

### Setting Up the POC

```bash
# Quick setup
./scripts/poc-setup.sh

# Manual setup
cp .env.poc .env
# Edit .env with your credentials
npm install
cd client && npm install && cd ..
npm run migrate
npm run seed
```

See [POC_SETUP.md](./POC_SETUP.md) for detailed instructions.

### Running the Application

```bash
# Start backend
npm run dev

# Start frontend (in another terminal)
cd client
npm run dev
```

### Accessing the Dashboard

- Frontend: http://localhost:5173
- Backend API: http://localhost:3000
- API Docs: http://localhost:3000/api-docs (if configured)

### Resetting Demo Data

```bash
npm run seed
```

See [DEMO_ACCOUNTS.md](./DEMO_ACCOUNTS.md) for details.

## Architecture Overview

```
┌─────────────────────────────────────────────────────────┐
│                     Gmail/Google Workspace               │
└────────────────────┬────────────────────────────────────┘
                     │ Gmail API (OAuth 2.0)
                     │
┌────────────────────▼────────────────────────────────────┐
│                   Backend (Node.js/Express)              │
│  - Email Processing                                      │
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

## Key Features

### Email Categorization
- Automatic classification into 6 categories
- Confidence scoring
- Manual review for low confidence

### Response Generation
- AI-powered draft creation
- Template-based responses
- Context-aware personalization

### Approval Workflow
- Review pending drafts
- Approve, edit, or reject
- Bulk operations

### Learning Engine
- Learns from feedback
- Improves over time
- Auto-send eligibility tracking

### Metrics Dashboard
- Approval rates
- Time saved
- Category performance

## API Quick Reference

### Get Pending Drafts
```bash
GET /api/drafts?category=event_inquiry&minConfidence=0.8
```

### Approve Draft
```bash
POST /api/drafts/:id/approve
```

### Edit and Send
```bash
PUT /api/drafts/:id/edit
```

### Get Metrics
```bash
GET /api/metrics?startDate=2024-01-01&endDate=2024-01-31
```

See [API_DOCUMENTATION.md](./API_DOCUMENTATION.md) for complete reference.

## Troubleshooting Quick Links

- [Cannot connect to database](./TROUBLESHOOTING.md#cannot-connect-to-postgresql)
- [Gmail OAuth fails](./TROUBLESHOOTING.md#oauth-authentication-fails)
- [OpenAI API errors](./TROUBLESHOOTING.md#openai-api-issues)
- [Frontend won't start](./TROUBLESHOOTING.md#frontend-wont-start)
- [Slow performance](./TROUBLESHOOTING.md#performance-issues)

## Support

### Getting Help

1. Check the relevant documentation file
2. Review [TROUBLESHOOTING.md](./TROUBLESHOOTING.md)
3. Check application logs in `logs/` directory
4. Contact the development team

### Reporting Issues

When reporting issues, include:
- Error messages and logs
- Steps to reproduce
- Environment details (OS, Node version, etc.)
- What you've already tried

### Contributing

To improve documentation:
1. Identify gaps or errors
2. Submit updates or corrections
3. Add examples and clarifications
4. Keep documentation up to date

## Additional Resources

### External Documentation

- [Gmail API Documentation](https://developers.google.com/gmail/api)
- [OpenAI API Documentation](https://platform.openai.com/docs)
- [PostgreSQL Documentation](https://www.postgresql.org/docs/)
- [React Documentation](https://react.dev/)
- [Express.js Documentation](https://expressjs.com/)

### Related Files

- `../README.md` - Project overview
- `../package.json` - Dependencies and scripts
- `../.env.example` - Environment variables template
- `../scripts/poc-setup.sh` - Quick setup script

## Version Information

- **Documentation Version:** 1.0.0
- **POC Version:** 1.0.0
- **Last Updated:** January 2024

## License

This documentation is part of the AI Email Automation Assistant project.

---

**Need help?** Start with the [POC Setup Guide](./POC_SETUP.md) or [Troubleshooting Guide](./TROUBLESHOOTING.md).
