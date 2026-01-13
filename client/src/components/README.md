# Frontend Components

## Draft Management Components

### DraftCard
Displays a single draft response in a card format with:
- Category badge and confidence score
- Original email preview
- Draft response preview
- Sender information and timestamps
- Selection checkbox for bulk actions

### DraftFilters
Provides filtering controls for the drafts list:
- Category filter dropdown
- Confidence threshold slider
- Date range filters (from/to)
- Apply and clear filter buttons
- Collapsible interface

### Pagination
Handles pagination for the drafts list:
- Page number navigation
- Previous/Next buttons
- Shows current range of items
- Responsive design for mobile and desktop

## Pages

### DraftsPage
Main page for viewing and managing pending draft responses:
- Fetches drafts from API with filters and pagination
- Displays drafts in a responsive grid layout
- Supports bulk selection and approval
- Shows loading, error, and empty states
- Integrates all draft management components
