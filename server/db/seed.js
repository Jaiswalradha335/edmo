import bcrypt from 'bcryptjs';

export const DEFAULT_CHANNEL_CONFIGS = [
  {
    channel_id: 'meta',
    channel_name: 'Meta Ads',
    category: 'Paid Social',
    is_paid: 1,
    cost_per_registration: 20,
    default_share: 0.30,
    description: 'Facebook and Instagram Feed, Reels, and Stories lead generation ads.',
  },
  {
    channel_id: 'linkedin',
    channel_name: 'LinkedIn Ads',
    category: 'Paid Social',
    is_paid: 1,
    cost_per_registration: 40,
    default_share: 0.25,
    description: 'Sponsored Content filtered by job title, industry, and career seniority.',
  },
  {
    channel_id: 'google_search',
    channel_name: 'Google Search Ads',
    category: 'Paid Search',
    is_paid: 1,
    cost_per_registration: 25,
    default_share: 0.30,
    description: 'High-intent search ads capturing active program and webinar queries.',
  },
  {
    channel_id: 'retargeting',
    channel_name: 'Retargeting Ads',
    category: 'Retargeting',
    is_paid: 1,
    cost_per_registration: 15,
    default_share: 0.15,
    description: 'Display and social reminder ads for landing page visitors who did not register.',
  },
  {
    channel_id: 'organic_social',
    channel_name: 'Organic Social Media',
    category: 'Organic',
    is_paid: 0,
    cost_per_registration: 0,
    default_share: 0,
    description: 'University channels, faculty spotlight clips, and countdown carousels.',
  },
  {
    channel_id: 'email',
    channel_name: 'Email Marketing',
    category: 'Owned Media',
    is_paid: 0,
    cost_per_registration: 0,
    default_share: 0,
    description: 'Targeted CRM nurture sequence to existing inquiries and opt-in subscribers.',
  },
];

export const DEMO_USERS = [
  {
    name: 'Maya Patel',
    email: 'marketing@example.edu',
    password: process.env.DEMO_MARKETING_PASSWORD || 'Marketing@2026!',
    role: 'MARKETING',
    department: 'Enrollment Marketing',
  },
  {
    name: 'Jordan Brooks',
    email: 'admissions@example.edu',
    password: process.env.DEMO_ADMISSIONS_PASSWORD || 'Admissions@2026!',
    role: 'ADMISSIONS_ADVISOR',
    department: 'Admissions Advising',
  },
];

export function seedDatabase(db, { includeSampleCampaigns = false } = {}) {
  const upsertChannel = db.prepare(`
    INSERT INTO channel_configs (
      channel_id, channel_name, category, is_paid, cost_per_registration, default_share, description
    ) VALUES (?, ?, ?, ?, ?, ?, ?)
    ON CONFLICT(channel_id) DO NOTHING
  `);

  for (const ch of DEFAULT_CHANNEL_CONFIGS) {
    upsertChannel.run(
      ch.channel_id,
      ch.channel_name,
      ch.category,
      ch.is_paid,
      ch.cost_per_registration,
      ch.default_share,
      ch.description
    );
  }

  const findUser = db.prepare('SELECT id FROM users WHERE email = ?');
  const insertUser = db.prepare(`
    INSERT INTO users (name, email, password_hash, role, department)
    VALUES (?, ?, ?, ?, ?)
  `);

  for (const u of DEMO_USERS) {
    const existing = findUser.get(u.email);
    if (!existing) {
      const hash = bcrypt.hashSync(u.password, 10);
      insertUser.run(u.name, u.email, hash, u.role, u.department);
    }
  }

  if (includeSampleCampaigns) {
    const countRow = db.prepare('SELECT COUNT(*) AS count FROM campaigns').get();
    if (countRow.count === 0) {
      seedSampleCampaigns(db);
    }
  }
}

function seedSampleCampaigns(db) {
  const marketingUser = db.prepare('SELECT id, name, email, role FROM users WHERE role = ?').get('MARKETING');
  if (!marketingUser) return;

  db.transaction(() => {
    const now = new Date();
    const daysAgo = (d) => new Date(now.getTime() - d * 86400000).toISOString();

    // Sample Campaign 1: LAUNCHED
    const brief1 = db
      .prepare(`
        INSERT INTO event_briefs (
          event_type, program, title, event_date, event_time, target_audience, registration_goal, paid_budget, created_by, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `)
      .run(
        'Webinar',
        'MS in Data Analytics',
        'Data Careers in 2027: Inside the MS Program',
        '2027-02-10',
        '6:00 PM EST',
        'Mid-career analysts and engineers seeking leadership roles',
        160,
        3500,
        marketingUser.id,
        daysAgo(14),
        daysAgo(10)
      );

    const camp1 = db
      .prepare(`
        INSERT INTO campaigns (
          brief_id, name, status, plan_approved_at, plan_approved_by, launched_at, launched_by, ai_provider, created_by, created_at, updated_at
        ) VALUES (?, ?, 'LAUNCHED', ?, ?, ?, ?, 'template', ?, ?, ?)
      `)
      .run(
        Number(brief1.lastInsertRowid),
        'Data Careers in 2027: Inside the MS Program',
        daysAgo(12),
        marketingUser.id,
        daysAgo(10),
        marketingUser.id,
        marketingUser.id,
        daysAgo(14),
        daysAgo(10)
      );
    const camp1Id = Number(camp1.lastInsertRowid);

    const recs1 = [
      ['meta', 'Meta Ads', 'Paid Social', 1, 1000, 1000, 20, 50, 1],
      ['linkedin', 'LinkedIn Ads', 'Paid Social', 1, 1000, 1000, 40, 25, 1],
      ['google_search', 'Google Search Ads', 'Paid Search', 1, 1000, 1000, 25, 40, 1],
      ['retargeting', 'Retargeting Ads', 'Retargeting', 1, 500, 500, 15, 33, 1],
      ['organic_social', 'Organic Social Media', 'Organic', 0, 0, 0, 0, 0, 1],
      ['email', 'Email Marketing', 'Owned Media', 0, 0, 0, 0, 0, 1],
    ];

    const insertRec = db.prepare(`
      INSERT INTO campaign_recommendations (
        campaign_id, channel_id, channel_name, category, target_audience, reason, is_paid, suggested_budget, allocated_budget, cost_per_registration, estimated_registrations, selected, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const insertLaunch = db.prepare(`
      INSERT INTO launch_records (
        campaign_id, channel_id, channel_name, is_paid, allocated_budget, estimated_registrations, status, launched_by, launched_at
      ) VALUES (?, ?, ?, ?, ?, ?, 'LIVE', ?, ?)
    `);

    for (const r of recs1) {
      insertRec.run(
        camp1Id,
        r[0],
        r[1],
        r[2],
        'Mid-career analysts and engineers seeking leadership roles',
        `Targeted ${r[1]} outreach to support MS in Data Analytics webinar registrations.`,
        r[3],
        r[4],
        r[5],
        r[6],
        r[7],
        r[8],
        daysAgo(13),
        daysAgo(12)
      );
      insertLaunch.run(camp1Id, r[0], r[1], r[3], r[5], r[7], marketingUser.id, daysAgo(10));
    }

    const insertAsset = db.prepare(`
      INSERT INTO campaign_assets (
        campaign_id, channel_id, channel_name, asset_type, title, content_json, status, validation_errors_json, is_valid, generation_provider, version, approved_at, approved_by, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, '[]', 1, 'template', 1, ?, ?, ?, ?)
    `);

    const insertApproval = db.prepare(`
      INSERT INTO asset_approvals (asset_id, campaign_id, user_id, decision, reason, compliance_snapshot_json, created_at)
      VALUES (?, ?, ?, 'APPROVED', 'Passed automated compliance checks.', '[]', ?)
    `);

    const camp1Assets = [
      [
        'meta',
        'Meta Ads',
        'AD_COPY',
        'Meta Ads Creative',
        JSON.stringify({
          headline: 'Explore Our MS in Data Analytics',
          description:
            'Join Connected University faculty on Feb 10 at 6:00 PM EST for a live webinar on curriculum, projects, and admissions.',
          callToAction: 'Register Now',
          targetAudience: 'Mid-career analysts and engineers seeking leadership roles',
        }),
      ],
      [
        'linkedin',
        'LinkedIn Ads',
        'AD_COPY',
        'LinkedIn Sponsored Post',
        JSON.stringify({
          headline: 'Advance Your Data Analytics Expertise',
          description:
            'Connect with faculty and advisors from Connected University during our live MS in Data Analytics info session.',
          callToAction: 'Save Your Seat',
          targetAudience: 'Mid-career analysts and engineers seeking leadership roles',
        }),
      ],
      [
        'google_search',
        'Google Search Ads',
        'AD_COPY',
        'Google Search Responsive Ad',
        JSON.stringify({
          headline: 'MS Data Analytics Webinar',
          description: 'Join Connected University live on Feb 10. Explore courses and Q&A with faculty.',
          callToAction: 'Register Today',
          targetAudience: 'Mid-career analysts and engineers seeking leadership roles',
        }),
      ],
      [
        'retargeting',
        'Retargeting Ads',
        'AD_COPY',
        'Retargeting Reminder Ad',
        JSON.stringify({
          headline: 'Complete Your Webinar Registration',
          description:
            'Still deciding? Reserve your spot for the MS in Data Analytics session on Feb 10 at 6:00 PM EST.',
          callToAction: 'Finish Registration',
          targetAudience: 'Website visitors who viewed the webinar landing page',
        }),
      ],
      [
        'landing_page',
        'Landing Page',
        'LANDING_PAGE',
        'Event Landing Page',
        JSON.stringify({
          headline: 'Data Careers in 2027: Inside the MS Program',
          subheadline: 'Live Webinar • Connected University • MS in Data Analytics',
          overview:
            'Meet faculty, tour the online curriculum, and ask live questions about admissions timelines and program outcomes.',
          eventDetails: 'February 10, 2027 at 6:00 PM EST • Online Live Session',
          highlights: [
            'Curriculum walkthrough with program faculty',
            'Overview of applied analytics capstone projects',
            'Live admissions Q&A with enrollment advisors',
          ],
          callToAction: 'Reserve Your Free Spot',
          disclaimer:
            'Connected University evaluates all applicants holistically. Individual outcomes vary by background and experience.',
        }),
      ],
      [
        'registration_form',
        'Registration Form',
        'REGISTRATION_FORM',
        'Student Registration Form',
        JSON.stringify({
          title: 'Register for Data Careers in 2027',
          description: 'Complete the form below to receive your webinar access link and reminders.',
          submitLabel: 'Complete Registration',
          fields: [
            { name: 'fullName', label: 'Full Name', type: 'text', required: true },
            { name: 'email', label: 'Email Address', type: 'email', required: true },
            { name: 'phone', label: 'Phone Number', type: 'tel', required: false },
            { name: 'currentRole', label: 'Current Role / Title', type: 'text', required: false },
          ],
          emailConsentRequired: true,
          emailConsentText:
            'I agree to receive email communications from Connected University regarding this webinar and academic program updates. I can unsubscribe at any time.',
        }),
      ],
    ];

    for (const a of camp1Assets) {
      const res = insertAsset.run(
        camp1Id,
        a[0],
        a[1],
        a[2],
        a[3],
        a[4],
        'APPROVED',
        daysAgo(11),
        marketingUser.id,
        daysAgo(12),
        daysAgo(11)
      );
      insertApproval.run(Number(res.lastInsertRowid), camp1Id, marketingUser.id, daysAgo(11));
    }

    // Sample Campaign 2: ASSETS_GENERATED (partially pending approvals for realistic dashboard)
    const brief2 = db
      .prepare(`
        INSERT INTO event_briefs (
          event_type, program, title, event_date, event_time, target_audience, registration_goal, paid_budget, created_by, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `)
      .run(
        'Open House',
        'MS in Cybersecurity',
        'Cybersecurity Virtual Open House',
        '2027-02-24',
        '7:00 PM EST',
        'IT professionals transitioning into security engineering',
        120,
        2400,
        marketingUser.id,
        daysAgo(5),
        daysAgo(3)
      );

    const camp2 = db
      .prepare(`
        INSERT INTO campaigns (
          brief_id, name, status, plan_approved_at, plan_approved_by, ai_provider, created_by, created_at, updated_at
        ) VALUES (?, ?, 'ASSETS_GENERATED', ?, ?, 'template', ?, ?, ?)
      `)
      .run(
        Number(brief2.lastInsertRowid),
        'Cybersecurity Virtual Open House',
        daysAgo(4),
        marketingUser.id,
        marketingUser.id,
        daysAgo(5),
        daysAgo(3)
      );
    const camp2Id = Number(camp2.lastInsertRowid);

    const recs2 = [
      ['meta', 'Meta Ads', 'Paid Social', 1, 800, 800, 20, 40, 1],
      ['google_search', 'Google Search Ads', 'Paid Search', 1, 1000, 1000, 25, 40, 1],
      ['retargeting', 'Retargeting Ads', 'Retargeting', 1, 600, 600, 15, 40, 1],
      ['linkedin', 'LinkedIn Ads', 'Paid Social', 1, 0, 0, 40, 0, 0],
      ['organic_social', 'Organic Social Media', 'Organic', 0, 0, 0, 0, 0, 1],
      ['email', 'Email Marketing', 'Owned Media', 0, 0, 0, 0, 0, 1],
    ];

    for (const r of recs2) {
      insertRec.run(
        camp2Id,
        r[0],
        r[1],
        r[2],
        'IT professionals transitioning into security engineering',
        `Channel recommendation tuned for the MS in Cybersecurity open house.`,
        r[3],
        r[4],
        r[5],
        r[6],
        r[7],
        r[8],
        daysAgo(5),
        daysAgo(4)
      );
    }

    const camp2Assets = [
      [
        'meta',
        'Meta Ads',
        'AD_COPY',
        'Meta Ads Creative',
        JSON.stringify({
          headline: 'MS in Cybersecurity Open House',
          description:
            'Explore labs, coursework, and admissions steps with Connected University faculty on Feb 24 at 7:00 PM EST.',
          callToAction: 'RSVP Now',
          targetAudience: 'IT professionals transitioning into security engineering',
        }),
        'APPROVED',
      ],
      [
        'google_search',
        'Google Search Ads',
        'AD_COPY',
        'Google Search Responsive Ad',
        JSON.stringify({
          headline: 'Cybersecurity Open House',
          description: 'Meet Connected University faculty online Feb 24. Explore curriculum and Q&A.',
          callToAction: 'Register Now',
          targetAudience: 'IT professionals transitioning into security engineering',
        }),
        'DRAFT',
      ],
      [
        'retargeting',
        'Retargeting Ads',
        'AD_COPY',
        'Retargeting Reminder Ad',
        JSON.stringify({
          headline: 'Save Your Open House Spot',
          description:
            'Still interested in our MS in Cybersecurity? Register for the live virtual open house on Feb 24.',
          callToAction: 'Register Now',
          targetAudience: 'Landing page visitors who did not register',
        }),
        'DRAFT',
      ],
      [
        'landing_page',
        'Landing Page',
        'LANDING_PAGE',
        'Event Landing Page',
        JSON.stringify({
          headline: 'Cybersecurity Virtual Open House',
          subheadline: 'Live Open House • Connected University • MS in Cybersecurity',
          overview:
            'Discover our hands-on virtual security labs, faculty mentorship, and flexible study schedule.',
          eventDetails: 'February 24, 2027 at 7:00 PM EST • Online Virtual Event',
          highlights: [
            'Live demo of our virtual cyber range labs',
            'Curriculum briefing from security faculty',
            'Admissions requirements and scholarship Q&A',
          ],
          callToAction: 'Reserve Your Seat',
          disclaimer: 'Admission decisions are based on holistic application review.',
        }),
        'APPROVED',
      ],
      [
        'registration_form',
        'Registration Form',
        'REGISTRATION_FORM',
        'Student Registration Form',
        JSON.stringify({
          title: 'Register for Cybersecurity Virtual Open House',
          description: 'Receive your open house link and preparation checklist by email.',
          submitLabel: 'Submit Registration',
          fields: [
            { name: 'fullName', label: 'Full Name', type: 'text', required: true },
            { name: 'email', label: 'Email Address', type: 'email', required: true },
            { name: 'experience', label: 'Years in IT', type: 'text', required: false },
          ],
          emailConsentRequired: true,
          emailConsentText:
            'I agree to receive email communications from Connected University about this event and admissions updates.',
        }),
        'DRAFT',
      ],
    ];

    for (const a of camp2Assets) {
      const res = insertAsset.run(
        camp2Id,
        a[0],
        a[1],
        a[2],
        a[3],
        a[4],
        a[5],
        a[5] === 'APPROVED' ? daysAgo(3) : null,
        a[5] === 'APPROVED' ? marketingUser.id : null,
        daysAgo(4),
        daysAgo(3)
      );
      if (a[5] === 'APPROVED') {
        insertApproval.run(Number(res.lastInsertRowid), camp2Id, marketingUser.id, daysAgo(3));
      }
    }

    const insertAudit = db.prepare(`
      INSERT INTO audit_logs (
        user_id, user_name, user_email, user_role, action, campaign_id, entity_type, entity_id, details_json, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `);

    const seedAudits = [
      ['CAMPAIGN_CREATED', camp1Id, { title: 'Data Careers in 2027: Inside the MS Program' }, daysAgo(14)],
      ['RECOMMENDATIONS_GENERATED', camp1Id, { count: 6, paidBudget: 3500 }, daysAgo(13)],
      ['PLAN_APPROVED', camp1Id, { selectedChannels: 6, totalBudget: 3500 }, daysAgo(12)],
      ['ASSETS_GENERATED', camp1Id, { count: 6, provider: 'template' }, daysAgo(12)],
      ['CAMPAIGN_LAUNCHED', camp1Id, { channelsLaunched: 6, estimatedRegistrations: 148 }, daysAgo(10)],
      ['CAMPAIGN_CREATED', camp2Id, { title: 'Cybersecurity Virtual Open House' }, daysAgo(5)],
      ['RECOMMENDATIONS_GENERATED', camp2Id, { count: 6, paidBudget: 2400 }, daysAgo(5)],
      ['PLAN_APPROVED', camp2Id, { selectedChannels: 5, totalBudget: 2400 }, daysAgo(4)],
      ['ASSETS_GENERATED', camp2Id, { count: 5, provider: 'template' }, daysAgo(4)],
    ];

    for (const [action, campId, details, ts] of seedAudits) {
      insertAudit.run(
        marketingUser.id,
        marketingUser.name,
        marketingUser.email,
        marketingUser.role,
        action,
        campId,
        'campaign',
        String(campId),
        JSON.stringify(details),
        ts
      );
    }
  });
}
