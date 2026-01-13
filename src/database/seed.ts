/**
 * Demo Data Seeding Script
 * Generates sample data for POC demonstration including:
 * - Sample emails for different categories
 * - Initial response templates
 * - User preferences with test configuration
 */

import { Pool } from 'pg';
import { config } from '../config/env';

const pool = new Pool({
  host: config.database.host,
  port: config.database.port,
  database: config.database.name,
  user: config.database.user,
  password: config.database.password,
});

// Demo user ID - use config if available, otherwise fallback to default
const DEMO_USER_ID = config.app.userEmail;

// Sample emails for different categories
const sampleEmails = [
  // Event Inquiries
  {
    id: 'email_001',
    threadId: 'thread_001',
    userId: DEMO_USER_ID,
    fromAddress: 'sarah.johnson@techcorp.com',
    toAddress: DEMO_USER_ID,
    subject: 'Corporate Team Building Event Inquiry',
    body: `Hi there,

I'm reaching out to inquire about hosting a corporate team building event for our company. We're looking at dates in late March or early April for approximately 50 people.

Could you provide information about:
- Available venues
- Catering options
- Team building activities you offer
- Pricing packages

Looking forward to hearing from you!

Best regards,
Sarah Johnson
HR Manager, TechCorp`,
    receivedAt: new Date('2024-01-15T09:30:00Z'),
    category: 'event_inquiry',
    categoryConfidence: 0.92,
    status: 'categorized',
  },
  {
    id: 'email_002',
    threadId: 'thread_002',
    userId: DEMO_USER_ID,
    fromAddress: 'michael.chen@startup.io',
    toAddress: DEMO_USER_ID,
    subject: 'Wedding Reception Venue Question',
    body: `Hello,

My fiancée and I are planning our wedding for September and we're interested in your venue. We have about 120 guests expected.

Can you tell me:
1. Is September 15th available?
2. What's included in your wedding packages?
3. Do you have preferred caterers or can we bring our own?
4. What are the rental hours?

Thank you!
Michael Chen`,
    receivedAt: new Date('2024-01-15T10:15:00Z'),
    category: 'event_inquiry',
    categoryConfidence: 0.89,
    status: 'categorized',
  },
  // Booking Confirmations
  {
    id: 'email_003',
    threadId: 'thread_003',
    userId: DEMO_USER_ID,
    fromAddress: 'events@globalcorp.com',
    toAddress: DEMO_USER_ID,
    subject: 'Re: Conference Booking - March 22nd',
    body: `Hi RTS Team,

Yes, we'd like to confirm our booking for the conference on March 22nd. We'll have 200 attendees as discussed.

Please send over the contract and invoice.

Thanks,
Jennifer Martinez
Event Coordinator, GlobalCorp`,
    receivedAt: new Date('2024-01-15T11:00:00Z'),
    category: 'booking_confirmation',
    categoryConfidence: 0.95,
    status: 'categorized',
  },
  {
    id: 'email_004',
    threadId: 'thread_004',
    userId: DEMO_USER_ID,
    fromAddress: 'david.park@university.edu',
    toAddress: DEMO_USER_ID,
    subject: 'Confirming Graduation Ceremony Venue',
    body: `Hello,

This email is to confirm our booking of your main hall for the graduation ceremony on June 10th, 2024, from 2 PM to 6 PM.

We confirm the capacity of 500 guests and the AV equipment package we discussed.

Please proceed with the booking.

Best,
Dr. David Park
Dean of Students`,
    receivedAt: new Date('2024-01-15T13:45:00Z'),
    category: 'booking_confirmation',
    categoryConfidence: 0.97,
    status: 'categorized',
  },
  // Technical Questions
  {
    id: 'email_005',
    threadId: 'thread_005',
    userId: DEMO_USER_ID,
    fromAddress: 'alex.rivera@techevents.com',
    toAddress: DEMO_USER_ID,
    subject: 'AV Equipment Specifications',
    body: `Hi,

We're planning a tech conference and need detailed specifications for your AV equipment:

- Projector lumens and resolution
- Sound system capacity
- Microphone types available
- Live streaming capabilities
- Technical support availability

Can you provide this information?

Thanks,
Alex Rivera`,
    receivedAt: new Date('2024-01-15T14:20:00Z'),
    category: 'technical_question',
    categoryConfidence: 0.88,
    status: 'categorized',
  },
  // Participant Queries
  {
    id: 'email_006',
    threadId: 'thread_006',
    userId: DEMO_USER_ID,
    fromAddress: 'participant123@email.com',
    toAddress: DEMO_USER_ID,
    subject: 'Question about Workshop on Jan 20th',
    body: `Hello,

I'm registered for the leadership workshop on January 20th. I have a few questions:

1. What time does it start exactly?
2. Is parking included?
3. Will lunch be provided?
4. What should I bring?

Thank you!
Emma Wilson`,
    receivedAt: new Date('2024-01-16T08:30:00Z'),
    category: 'participant_query',
    categoryConfidence: 0.91,
    status: 'categorized',
  },
  // Vendor Communications
  {
    id: 'email_007',
    threadId: 'thread_007',
    userId: DEMO_USER_ID,
    fromAddress: 'sales@cateringpro.com',
    toAddress: DEMO_USER_ID,
    subject: 'Updated Menu Options for Q1 2024',
    body: `Dear RTS Team,

We've updated our catering menu for Q1 2024 with new seasonal options. Attached is our latest menu and pricing.

We'd love to discuss how we can support your upcoming events.

Best regards,
Marcus Thompson
CateringPro Sales`,
    receivedAt: new Date('2024-01-16T09:00:00Z'),
    category: 'vendor_communication',
    categoryConfidence: 0.86,
    status: 'categorized',
  },
  // Manual Review (low confidence)
  {
    id: 'email_008',
    threadId: 'thread_008',
    userId: DEMO_USER_ID,
    fromAddress: 'random@example.com',
    toAddress: DEMO_USER_ID,
    subject: 'Quick question',
    body: `Hey,

Can you help me with something?

Thanks`,
    receivedAt: new Date('2024-01-16T10:00:00Z'),
    category: 'manual_review',
    categoryConfidence: 0.45,
    status: 'categorized',
  },
];

// Response templates for different categories
const responseTemplates = [
  {
    category: 'event_inquiry',
    template: `Dear {{senderName}},

Thank you for your interest in RTS Events! We'd be delighted to help you plan your {{eventType}}.

Based on your requirements for {{guestCount}} guests, we have several excellent options available. Our venues offer:
- Flexible space configurations
- Full catering services with customizable menus
- Professional event coordination
- State-of-the-art AV equipment

I'd love to schedule a call to discuss your specific needs and provide you with a detailed proposal. Are you available for a brief call this week?

You can also view our venue options and packages at: www.rts-events.com/venues

Looking forward to creating a memorable event with you!

Best regards,
RTS Events Team`,
    variables: ['senderName', 'eventType', 'guestCount'],
  },
  {
    category: 'booking_confirmation',
    template: `Dear {{senderName}},

Thank you for confirming your booking with RTS Events!

Event Details:
- Date: {{eventDate}}
- Venue: {{venueName}}
- Expected Guests: {{guestCount}}
- Duration: {{duration}}

We're excited to host your event. I'll send over the contract and invoice within the next 24 hours. Once we receive your signed contract and deposit, your booking will be fully confirmed.

If you have any questions or need to make any changes, please don't hesitate to reach out.

Best regards,
RTS Events Team`,
    variables: ['senderName', 'eventDate', 'venueName', 'guestCount', 'duration'],
  },
  {
    category: 'technical_question',
    template: `Dear {{senderName}},

Thank you for your inquiry about our technical capabilities.

Here are the specifications you requested:

{{technicalDetails}}

Our technical team is available on-site during all events to ensure everything runs smoothly. We also offer pre-event technical walkthroughs to test all equipment.

Would you like to schedule a site visit to see our facilities and equipment in person?

Best regards,
RTS Events Technical Team`,
    variables: ['senderName', 'technicalDetails'],
  },
  {
    category: 'participant_query',
    template: `Dear {{senderName}},

Thank you for reaching out about the {{eventName}} on {{eventDate}}.

Here are the details you requested:

{{eventDetails}}

If you have any other questions before the event, please feel free to contact us. We look forward to seeing you there!

Best regards,
RTS Events Team`,
    variables: ['senderName', 'eventName', 'eventDate', 'eventDetails'],
  },
  {
    category: 'vendor_communication',
    template: `Dear {{senderName}},

Thank you for reaching out. We appreciate our partnership with {{companyName}}.

{{responseContent}}

We'll be in touch if we have any upcoming events that would be a good fit for your services.

Best regards,
RTS Events Team`,
    variables: ['senderName', 'companyName', 'responseContent'],
  },
];

// Sample draft responses for demonstration
const sampleDrafts = [
  {
    emailId: 'email_001',
    subject: 'Re: Corporate Team Building Event Inquiry',
    body: `Dear Sarah,

Thank you for your interest in RTS Events! We'd be delighted to help you plan your corporate team building event.

Based on your requirements for 50 guests in late March or early April, we have several excellent options available. Our venues offer:
- Flexible space configurations perfect for team activities
- Full catering services with customizable menus (including dietary accommodations)
- Professional event coordination and team building facilitation
- State-of-the-art AV equipment for presentations

I'd love to schedule a call to discuss your specific needs and provide you with a detailed proposal. Are you available for a brief call this week?

You can also view our venue options and packages at: www.rts-events.com/venues

Looking forward to creating a memorable event with you!

Best regards,
RTS Events Team`,
    confidence: 0.88,
    status: 'pending_review',
    autoSent: false,
  },
  {
    emailId: 'email_002',
    subject: 'Re: Wedding Reception Venue Question',
    body: `Dear Michael,

Congratulations on your upcoming wedding! We'd be honored to host your special day.

Regarding your questions:
1. September 15th is currently available - I'll place a hold on it for you
2. Our wedding packages include venue rental, tables/chairs, linens, basic lighting, and day-of coordination
3. We have preferred caterers but also allow outside catering with prior approval
4. Standard rental is 6 hours, with options to extend

For 120 guests, I recommend our Grand Ballroom. I'd love to schedule a venue tour so you and your fiancée can see the space in person.

Are you available this weekend or next week for a tour?

Best regards,
RTS Events Team`,
    confidence: 0.85,
    status: 'pending_review',
    autoSent: false,
  },
  {
    emailId: 'email_003',
    subject: 'Re: Conference Booking - March 22nd',
    body: `Dear Jennifer,

Thank you for confirming your booking with RTS Events!

Event Details:
- Date: March 22nd, 2024
- Venue: Conference Center
- Expected Guests: 200
- Duration: Full day (8 AM - 6 PM)

We're excited to host your conference. I'll send over the contract and invoice within the next 24 hours. Once we receive your signed contract and deposit, your booking will be fully confirmed.

If you have any questions or need to make any changes, please don't hesitate to reach out.

Best regards,
RTS Events Team`,
    confidence: 0.94,
    status: 'pending_review',
    autoSent: false,
  },
  {
    emailId: 'email_006',
    subject: 'Re: Question about Workshop on Jan 20th',
    body: `Dear Emma,

Thank you for reaching out about the Leadership Workshop on January 20th.

Here are the details you requested:

- Start Time: 9:00 AM (please arrive by 8:45 AM for check-in)
- Parking: Complimentary parking is available in our main lot
- Lunch: Yes, lunch and refreshments are included
- What to Bring: Just yourself and a notebook! All materials will be provided

The workshop will run until 4:00 PM with breaks throughout the day.

If you have any other questions before the event, please feel free to contact us. We look forward to seeing you there!

Best regards,
RTS Events Team`,
    confidence: 0.90,
    status: 'pending_review',
    autoSent: false,
  },
];

// User preferences with test configuration
const userPreferences = {
  userId: DEMO_USER_ID,
  autoSendCategories: ['booking_confirmation'],
  notificationSettings: {
    emailNotifications: true,
    draftReadyNotifications: true,
    autoSendNotifications: true,
    errorNotifications: true,
  },
  gmailTokens: null, // Will be set during OAuth flow
};

/**
 * Seed the database with demo data
 */
async function seedDatabase() {
  const client = await pool.connect();
  
  try {
    console.log('Starting database seeding...');
    
    // Start transaction
    await client.query('BEGIN');
    
    // Clear existing demo data
    console.log('Clearing existing demo data...');
    await client.query('DELETE FROM feedback_history WHERE draft_id IN (SELECT id FROM draft_responses WHERE email_id LIKE \'email_%\')');
    await client.query('DELETE FROM draft_responses WHERE email_id LIKE \'email_%\'');
    await client.query('DELETE FROM emails WHERE id LIKE \'email_%\'');
    await client.query('DELETE FROM response_templates WHERE category IN (\'event_inquiry\', \'booking_confirmation\', \'technical_question\', \'participant_query\', \'vendor_communication\')');
    await client.query('DELETE FROM user_preferences WHERE user_id = $1', [DEMO_USER_ID]);
    
    // Insert sample emails
    console.log(`Inserting ${sampleEmails.length} sample emails...`);
    for (const email of sampleEmails) {
      await client.query(
        `INSERT INTO emails (id, thread_id, user_id, from_address, to_address, subject, body, received_at, category, category_confidence, status)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)`,
        [
          email.id,
          email.threadId,
          email.userId,
          email.fromAddress,
          email.toAddress,
          email.subject,
          email.body,
          email.receivedAt,
          email.category,
          email.categoryConfidence,
          email.status,
        ]
      );
    }
    
    // Insert response templates
    console.log(`Inserting ${responseTemplates.length} response templates...`);
    for (const template of responseTemplates) {
      await client.query(
        `INSERT INTO response_templates (category, template, variables, usage_count, approval_count, active)
         VALUES ($1, $2, $3, $4, $5, $6)`,
        [
          template.category,
          template.template,
          JSON.stringify(template.variables),
          0,
          0,
          true,
        ]
      );
    }
    
    // Insert sample draft responses
    console.log(`Inserting ${sampleDrafts.length} sample draft responses...`);
    for (const draft of sampleDrafts) {
      await client.query(
        `INSERT INTO draft_responses (email_id, subject, body, confidence, status, auto_sent)
         VALUES ($1, $2, $3, $4, $5, $6)`,
        [
          draft.emailId,
          draft.subject,
          draft.body,
          draft.confidence,
          draft.status,
          draft.autoSent,
        ]
      );
    }
    
    // Insert user preferences
    console.log('Inserting user preferences...');
    await client.query(
      `INSERT INTO user_preferences (user_id, auto_send_categories, notification_settings)
       VALUES ($1, $2, $3)`,
      [
        userPreferences.userId,
        JSON.stringify(userPreferences.autoSendCategories),
        JSON.stringify(userPreferences.notificationSettings),
      ]
    );
    
    // Commit transaction
    await client.query('COMMIT');
    
    console.log('\n✅ Database seeding completed successfully!');
    console.log('\nSeeded data summary:');
    console.log(`- ${sampleEmails.length} sample emails`);
    console.log(`- ${responseTemplates.length} response templates`);
    console.log(`- ${sampleDrafts.length} draft responses`);
    console.log(`- 1 demo user with preferences`);
    console.log(`\nDemo user: ${DEMO_USER_ID}`);
    
  } catch (error) {
    // Rollback on error
    await client.query('ROLLBACK');
    console.error('❌ Error seeding database:', error);
    throw error;
  } finally {
    client.release();
    await pool.end();
  }
}

// Run seeding if executed directly
if (require.main === module) {
  seedDatabase()
    .then(() => {
      console.log('\nSeeding script completed.');
      process.exit(0);
    })
    .catch((error) => {
      console.error('Seeding script failed:', error);
      process.exit(1);
    });
}

export { seedDatabase };
