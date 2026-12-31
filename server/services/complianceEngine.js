export const GOOGLE_HEADLINE_MAX = 30;
export const GOOGLE_DESCRIPTION_MAX = 90;

const GUARANTEED_ADMISSION_PATTERNS = [
  /\bguarante(?:e|ed|es|eing)\s+(?:your\s+|you\s+|a\s+|an\s+|instant\s+|direct\s+|fast\s+)?(?:admission|admissions|acceptance|accepted|admitted|entry|enrollment|spot|seat|offer)\b/i,
  /\badmission(?:s)?\s+(?:is\s+|are\s+)?guaranteed\b/i,
  /\bacceptance\s+(?:is\s+)?guaranteed\b/i,
  /\b100%\s*(?:guaranteed\s+)?(?:admission|admissions|acceptance|accepted|admitted)\b/i,
  /\b(?:automatic|assured|certain|definite|sure[\s-]?shot)\s+(?:admission|admissions|acceptance|enrollment)\b/i,
  /\b(?:promise|promises|promised)\s+(?:your\s+|you\s+|a\s+)?(?:admission|admissions|acceptance|spot|seat)\b/i,
  /\beveryone\s+(?:is|gets)\s+(?:admitted|accepted)\b/i,
  /\bdefinitely\s+(?:get\s+)?(?:admitted|accepted)\b/i,
  /\bno\s+rejection\b/i,
  /\bguaranteed\s+entry\b/i,
];

const GUARANTEED_OUTCOME_PATTERNS = [
  /\bguarante(?:e|ed|es|eing)\s+(?:your\s+|you\s+|a\s+|an\s+|higher\s+|six[\s-]figure\s+)?(?:job|jobs|employment|placement|placements|salary|salaries|raise|raises|promotion|promotions|income|career|career\s+success|outcome|outcomes|success|roi|hiring|hired|degree)\b/i,
  /\b(?:job|employment|placement|salary|career|outcome|success)\s+(?:is\s+|are\s+)?guaranteed\b/i,
  /\b100%\s*(?:job|jobs|employment|placement|placements|salary|success|hired|outcome|outcomes|guaranteed)\b/i,
  /\b(?:assured|certain|automatic|sure[\s-]?shot)\s+(?:job|jobs|employment|placement|salary|career\s+success|outcome|outcomes|success|raise|promotion)\b/i,
  /\b(?:promise|promises|promised)\s+(?:your\s+|you\s+|a\s+|an\s+)?(?:job|jobs|employment|placement|salary|raise|promotion|career\s+success|outcome|outcomes|success)\b/i,
  /\bdefinitely\s+(?:get\s+)?(?:hired|placed|promoted|a\s+job|a\s+raise)\b/i,
  /\bguaranteed\s+results?\b/i,
  /\bguaranteed\s+to\s+(?:get|land|earn|succeed|graduate|pass|boost|advance|double)\b/i,
  /\bdouble\s+your\s+salary\s+guaranteed\b/i,
  /\byou\s+will\s+(?:definitely|certainly|100%)\s+(?:get\s+a\s+job|be\s+hired|succeed|earn|be\s+admitted|get\s+accepted)\b/i,
];

function checkProhibitedText(text, fieldLabel) {
  const errors = [];
  if (typeof text !== 'string' || !text.trim()) return errors;

  for (const regex of GUARANTEED_ADMISSION_PATTERNS) {
    const match = text.match(regex);
    if (match) {
      errors.push({
        rule: 'NO_GUARANTEED_ADMISSION',
        field: fieldLabel,
        message: `${fieldLabel} contains a prohibited guaranteed-admission claim: "${match[0]}".`,
      });
      break;
    }
  }

  for (const regex of GUARANTEED_OUTCOME_PATTERNS) {
    const match = text.match(regex);
    if (match) {
      errors.push({
        rule: 'NO_GUARANTEED_OUTCOME',
        field: fieldLabel,
        message: `${fieldLabel} contains a prohibited guaranteed-outcome claim: "${match[0]}".`,
      });
      break;
    }
  }

  return errors;
}

/**
 * Validates an asset's content entirely on the server.
 * Never trusts validation flags supplied by the client.
 */
export function validateAssetCompliance(asset) {
  const errors = [];
  const content =
    typeof asset.content === 'string'
      ? safeParseJson(asset.content)
      : asset.content && typeof asset.content === 'object'
        ? asset.content
        : typeof asset.content_json === 'string'
          ? safeParseJson(asset.content_json)
          : {};

  const assetType = asset.assetType || asset.asset_type;
  const channelId = asset.channelId || asset.channel_id;

  if (assetType === 'AD_COPY') {
    const headline = String(content.headline ?? '');
    const description = String(content.description ?? '');
    const callToAction = String(content.callToAction ?? '');
    const targetAudience = String(content.targetAudience ?? '');

    if (!headline.trim()) {
      errors.push({
        rule: 'REQUIRED_FIELD',
        field: 'headline',
        message: 'Ad headline is required.',
      });
    }
    if (!description.trim()) {
      errors.push({
        rule: 'REQUIRED_FIELD',
        field: 'description',
        message: 'Ad description is required.',
      });
    }
    if (!callToAction.trim()) {
      errors.push({
        rule: 'REQUIRED_FIELD',
        field: 'callToAction',
        message: 'Call to action is required.',
      });
    }

    if (channelId === 'google_search') {
      if (headline.length > GOOGLE_HEADLINE_MAX) {
        errors.push({
          rule: 'GOOGLE_HEADLINE_MAX_LENGTH',
          field: 'headline',
          message: `Google Search headline is ${headline.length} characters (maximum allowed is ${GOOGLE_HEADLINE_MAX}). Shorten by ${headline.length - GOOGLE_HEADLINE_MAX} character${headline.length - GOOGLE_HEADLINE_MAX === 1 ? '' : 's'}.`,
          currentLength: headline.length,
          maxLength: GOOGLE_HEADLINE_MAX,
        });
      }
      if (description.length > GOOGLE_DESCRIPTION_MAX) {
        errors.push({
          rule: 'GOOGLE_DESCRIPTION_MAX_LENGTH',
          field: 'description',
          message: `Google Search description is ${description.length} characters (maximum allowed is ${GOOGLE_DESCRIPTION_MAX}). Shorten by ${description.length - GOOGLE_DESCRIPTION_MAX} character${description.length - GOOGLE_DESCRIPTION_MAX === 1 ? '' : 's'}.`,
          currentLength: description.length,
          maxLength: GOOGLE_DESCRIPTION_MAX,
        });
      }
    }

    errors.push(...checkProhibitedText(headline, 'Headline'));
    errors.push(...checkProhibitedText(description, 'Description'));
    errors.push(...checkProhibitedText(callToAction, 'Call to action'));
    errors.push(...checkProhibitedText(targetAudience, 'Target audience'));
  } else if (assetType === 'LANDING_PAGE') {
    const headline = String(content.headline ?? '');
    const subheadline = String(content.subheadline ?? '');
    const overview = String(content.overview ?? '');
    const eventDetails = String(content.eventDetails ?? '');
    const callToAction = String(content.callToAction ?? '');
    const disclaimer = String(content.disclaimer ?? '');
    const highlights = Array.isArray(content.highlights) ? content.highlights : [];

    if (!headline.trim()) {
      errors.push({
        rule: 'REQUIRED_FIELD',
        field: 'headline',
        message: 'Landing page headline is required.',
      });
    }
    if (!overview.trim()) {
      errors.push({
        rule: 'REQUIRED_FIELD',
        field: 'overview',
        message: 'Landing page overview is required.',
      });
    }

    errors.push(...checkProhibitedText(headline, 'Headline'));
    errors.push(...checkProhibitedText(subheadline, 'Subheadline'));
    errors.push(...checkProhibitedText(overview, 'Overview'));
    errors.push(...checkProhibitedText(eventDetails, 'Event details'));
    errors.push(...checkProhibitedText(callToAction, 'Call to action'));
    errors.push(...checkProhibitedText(disclaimer, 'Disclaimer'));
    highlights.forEach((item, idx) => {
      errors.push(...checkProhibitedText(String(item ?? ''), `Highlight ${idx + 1}`));
    });
  } else if (assetType === 'REGISTRATION_FORM') {
    const title = String(content.title ?? '');
    const description = String(content.description ?? '');
    const submitLabel = String(content.submitLabel ?? '');
    const emailConsentRequired = content.emailConsentRequired === true;
    const emailConsentText = String(content.emailConsentText ?? '').trim();
    const fields = Array.isArray(content.fields) ? content.fields : [];

    if (!title.trim()) {
      errors.push({
        rule: 'REQUIRED_FIELD',
        field: 'title',
        message: 'Registration form title is required.',
      });
    }

    const hasEmailConsentFieldInList = fields.some(
      (f) =>
        f &&
        (f.type === 'consent' ||
          f.name === 'emailConsent' ||
          /email[\s_-]*consent/i.test(`${f.name ?? ''} ${f.label ?? ''}`))
    );

    const hasConsentWording =
      emailConsentText.length >= 10 &&
      /\b(email|communications?|updates?|consent|agree|opt[\s-]?in|receive)\b/i.test(emailConsentText);

    if (!emailConsentRequired && !hasEmailConsentFieldInList) {
      errors.push({
        rule: 'EMAIL_CONSENT_REQUIRED',
        field: 'emailConsentRequired',
        message:
          'Registration form must include an explicit email-consent opt-in field before approval.',
      });
    } else if (!emailConsentRequired || !hasConsentWording) {
      errors.push({
        rule: 'EMAIL_CONSENT_REQUIRED',
        field: 'emailConsentText',
        message:
          'Registration form must enable the email-consent checkbox and provide clear email opt-in wording (at least 10 characters referencing email, consent, or communications).',
      });
    }

    errors.push(...checkProhibitedText(title, 'Form title'));
    errors.push(...checkProhibitedText(description, 'Form description'));
    errors.push(...checkProhibitedText(submitLabel, 'Submit button label'));
    errors.push(...checkProhibitedText(emailConsentText, 'Email consent text'));
    fields.forEach((f, idx) => {
      errors.push(...checkProhibitedText(String(f?.label ?? ''), `Field ${idx + 1} label`));
    });
  }

  return {
    isValid: errors.length === 0,
    errors,
  };
}

export function safeParseJson(str) {
  try {
    return JSON.parse(str);
  } catch {
    return {};
  }
}

export function formatAssetRow(row) {
  let content = {};
  let validationErrors = [];
  try {
    content = row.content_json ? JSON.parse(row.content_json) : {};
  } catch {
    content = {};
  }
  try {
    validationErrors = row.validation_errors_json ? JSON.parse(row.validation_errors_json) : [];
  } catch {
    validationErrors = [];
  }

  return {
    id: row.id,
    campaignId: row.campaign_id,
    campaignName: row.campaign_name ?? null,
    campaignStatus: row.campaign_status ?? null,
    channelId: row.channel_id,
    channelName: row.channel_name,
    assetType: row.asset_type,
    title: row.title,
    content,
    status: row.status,
    validationErrors,
    isValid: Number(row.is_valid) === 1,
    generationProvider: row.generation_provider,
    version: row.version,
    approvedAt: row.approved_at,
    approvedBy: row.approved_by,
    approvedByName: row.approved_by_name ?? null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}
