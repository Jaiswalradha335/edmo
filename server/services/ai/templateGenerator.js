import { GOOGLE_DESCRIPTION_MAX, GOOGLE_HEADLINE_MAX } from '../complianceEngine.js';

function trimAtWordBoundary(text, max) {
  const clean = String(text || '').replace(/\s+/g, ' ').trim();
  if (clean.length <= max) return clean;
  const sliced = clean.slice(0, max);
  const lastSpace = sliced.lastIndexOf(' ');
  const trimmed = lastSpace >= Math.floor(max * 0.5) ? sliced.slice(0, lastSpace) : sliced;
  return trimmed.replace(/[,.:;\-–\s]+$/, '');
}

function formatDateShort(isoDate) {
  if (!isoDate) return 'soon';
  const parts = String(isoDate).split('-');
  if (parts.length !== 3) return String(isoDate);
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const monthIdx = Number(parts[1]) - 1;
  const day = Number(parts[2]);
  if (monthIdx < 0 || monthIdx > 11 || Number.isNaN(day)) return String(isoDate);
  return `${months[monthIdx]} ${day}, ${parts[0]}`;
}

export class TemplateGenerator {
  constructor() {
    this.providerName = 'template';
  }

  async generateAdCopy(brief, channel, variationSeed = 0) {
    const shortDate = formatDateShort(brief.event_date);
    const v = variationSeed % 3;
    const channelId = channel.channel_id || channel.channelId;
    const program = brief.program;
    const eventType = brief.event_type;
    const audience = channel.target_audience || channel.targetAudience || brief.target_audience;

    if (channelId === 'google_search') {
      const headlines = [
        `${program} ${eventType}`,
        `Join Our ${program} Event`,
        `Explore ${program} Live`,
      ];
      const descriptions = [
        `Join Connected University on ${shortDate} at ${brief.event_time}. Live Q&A and program overview.`,
        `Explore our ${program} ${eventType.toLowerCase()} on ${shortDate}. Meet faculty and advisors online.`,
        `Learn about ${program} curriculum & admissions on ${shortDate}. Reserve your free spot.`,
      ];
      return {
        headline: trimAtWordBoundary(headlines[v], GOOGLE_HEADLINE_MAX),
        description: trimAtWordBoundary(descriptions[v], GOOGLE_DESCRIPTION_MAX),
        callToAction: ['Register Now', 'Save Your Seat', 'Reserve Free Spot'][v],
        targetAudience: audience,
      };
    }

    if (channelId === 'meta') {
      const headlines = [
        `${brief.title}`,
        `Explore ${program} at Connected University`,
        `Live ${eventType}: ${program}`,
      ];
      const descriptions = [
        `Join Connected University on ${shortDate} at ${brief.event_time} for "${brief.title}". Meet faculty, preview the ${program} curriculum, and ask your admissions questions live.`,
        `Thinking about advancing your education? Attend our ${program} ${eventType.toLowerCase()} on ${shortDate} at ${brief.event_time} designed for ${audience.toLowerCase()}.`,
        `Discover what sets Connected University's ${program} apart. Join our live ${eventType.toLowerCase()} on ${shortDate} at ${brief.event_time} and connect with enrollment advisors.`,
      ];
      return {
        headline: headlines[v],
        description: descriptions[v],
        callToAction: ['Register Now', 'Learn More & RSVP', 'Reserve Your Spot'][v],
        targetAudience: audience,
      };
    }

    if (channelId === 'linkedin') {
      const headlines = [
        `Advance Your Path with ${program}`,
        `${program} Executive ${eventType} — ${shortDate}`,
        `Connect with Connected University Faculty`,
      ];
      const descriptions = [
        `Designed for ${audience.toLowerCase()}, this live ${eventType.toLowerCase()} on ${shortDate} at ${brief.event_time} covers curriculum structure, flexible scheduling, and holistic admissions criteria for our ${program}.`,
        `Join faculty leaders and admissions advisors from Connected University to explore how our ${program} supports career-focused professionals. Live on ${shortDate} at ${brief.event_time}.`,
        `Get insider perspective on Connected University's ${program} during "${brief.title}" on ${shortDate}. Ask questions live and plan your next academic step.`,
      ];
      return {
        headline: headlines[v],
        description: descriptions[v],
        callToAction: ['Save Your Seat', 'Register on LinkedIn', 'RSVP Today'][v],
        targetAudience: audience,
      };
    }

    if (channelId === 'retargeting') {
      const headlines = [
        `Complete Your ${program} RSVP`,
        `Seats Still Open for ${shortDate}`,
        `Still Considering Our ${eventType}?`,
      ];
      const descriptions = [
        `You recently viewed "${brief.title}". Don't miss our live ${program} session on ${shortDate} at ${brief.event_time} — registration takes under a minute.`,
        `A quick reminder: Connected University's ${program} ${eventType.toLowerCase()} happens ${shortDate} at ${brief.event_time}. Reserve your free spot before registration closes.`,
        `Have questions about admissions, tuition, or coursework? Join us live on ${shortDate} at ${brief.event_time} to speak directly with our ${program} team.`,
      ];
      return {
        headline: headlines[v],
        description: descriptions[v],
        callToAction: ['Finish Registration', 'Claim Your Spot', 'Register Today'][v],
        targetAudience: audience,
      };
    }

    // Fallback for any other channel
    return {
      headline: `${brief.title}`,
      description: `Join Connected University on ${shortDate} at ${brief.event_time} for our ${program} ${eventType.toLowerCase()}.`,
      callToAction: 'Register Now',
      targetAudience: audience,
    };
  }

  async generateLandingPage(brief, variationSeed = 0) {
    const shortDate = formatDateShort(brief.event_date);
    const v = variationSeed % 3;
    const subheadlines = [
      `${brief.event_type} • Connected University • ${brief.program}`,
      `Live Online Session • ${shortDate} at ${brief.event_time}`,
      `Explore ${brief.program} • Hosted by Connected University`,
    ];
    const overviews = [
      `Join Connected University for "${brief.title}" on ${shortDate} at ${brief.event_time}. Tailored for ${brief.target_audience.toLowerCase()}, this session walks through our ${brief.program} curriculum, flexible pacing, and admissions process.`,
      `Curious about what it takes to thrive in our ${brief.program}? Meet program faculty and admissions advisors live on ${shortDate} at ${brief.event_time} for an interactive walkthrough and open Q&A.`,
      `Get clear, practical answers about Connected University's ${brief.program} during our upcoming ${brief.event_type.toLowerCase()} on ${shortDate} at ${brief.event_time}. Designed with ${brief.target_audience.toLowerCase()} in mind.`,
    ];

    return {
      headline: brief.title,
      subheadline: subheadlines[v],
      overview: overviews[v],
      eventDetails: `${shortDate} at ${brief.event_time} • Connected University ${brief.event_type}`,
      highlights: [
        `Interactive ${brief.program} curriculum overview with faculty`,
        `Flexible scheduling and support resources for ${brief.target_audience.toLowerCase()}`,
        `Live admissions Q&A covering application timelines and financial aid`,
      ],
      callToAction: ['Reserve Your Free Spot', 'Save Your Seat Today', 'Register for the Event'][v],
      disclaimer:
        'Connected University reviews every application holistically. Participation in this event does not guarantee admission, employment, or specific career outcomes.',
    };
  }

  async generateRegistrationForm(brief, variationSeed = 0) {
    const shortDate = formatDateShort(brief.event_date);
    const v = variationSeed % 2;
    return {
      title: `Register for ${brief.title}`,
      description: `Reserve your spot for our ${brief.program} ${brief.event_type.toLowerCase()} on ${shortDate} at ${brief.event_time}. Access details will be sent by email.`,
      submitLabel: v === 0 ? 'Complete Registration' : 'Reserve My Seat',
      fields: [
        { name: 'fullName', label: 'Full Name', type: 'text', required: true },
        { name: 'email', label: 'Email Address', type: 'email', required: true },
        { name: 'phone', label: 'Phone Number', type: 'tel', required: false },
        { name: 'programInterest', label: 'Intended Start Term', type: 'text', required: false },
        {
          name: 'emailConsent',
          label: 'Email Communications Consent',
          type: 'consent',
          required: true,
        },
      ],
      emailConsentRequired: true,
      emailConsentText: `I agree to receive email communications from Connected University regarding "${brief.title}", event reminders, and ${brief.program} admissions updates. I may unsubscribe at any time.`,
    };
  }
}
