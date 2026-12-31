import { TemplateGenerator } from './templateGenerator.js';

export class LLMGenerator {
  constructor({ apiKey, model = 'gemini-2.0-flash' } = {}) {
    this.apiKey = apiKey || '';
    this.model = model;
    this.providerName = 'gemini';
    this.fallback = new TemplateGenerator();
  }

  isConfigured() {
    return Boolean(this.apiKey && this.apiKey.trim().length > 0);
  }

  async callGeminiJson(prompt) {
    if (!this.isConfigured()) {
      throw new Error('GEMINI_API_KEY is not configured. Using offline TemplateGenerator instead.');
    }

    const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(
      this.model
    )}:generateContent?key=${encodeURIComponent(this.apiKey)}`;

    const response = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
        generationConfig: {
          temperature: 0.7,
          responseMimeType: 'application/json',
        },
      }),
    });

    if (!response.ok) {
      const errorText = await response.text().catch(() => '');
      throw new Error(`Gemini API request failed (${response.status}): ${errorText.slice(0, 200)}`);
    }

    const data = await response.json();
    const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!rawText) {
      throw new Error('Gemini API returned an empty response.');
    }

    return JSON.parse(rawText);
  }

  async generateAdCopy(brief, channel, variationSeed = 0) {
    if (!this.isConfigured()) {
      return this.fallback.generateAdCopy(brief, channel, variationSeed);
    }

    const channelId = channel.channel_id || channel.channelId;
    const googleRule =
      channelId === 'google_search'
        ? 'Strict Google Search limits: headline <= 30 characters, description <= 90 characters.'
        : 'Keep headline concise and description under 220 characters.';

    const prompt = [
      'You are an admissions marketing copywriter for Connected University.',
      'Return ONLY valid JSON with keys: headline, description, callToAction, targetAudience.',
      'Never promise guaranteed admission, acceptance, jobs, salaries, or outcomes.',
      googleRule,
      `Event: ${brief.title} (${brief.event_type})`,
      `Program: ${brief.program}`,
      `Date/Time: ${brief.event_date} at ${brief.event_time}`,
      `Audience: ${channel.target_audience || brief.target_audience}`,
      `Channel: ${channel.channel_name}`,
      `Variation seed: ${variationSeed}`,
    ].join('\n');

    const json = await this.callGeminiJson(prompt);
    return {
      headline: String(json.headline || ''),
      description: String(json.description || ''),
      callToAction: String(json.callToAction || 'Register Now'),
      targetAudience: String(json.targetAudience || channel.target_audience || brief.target_audience),
    };
  }

  async generateLandingPage(brief, variationSeed = 0) {
    if (!this.isConfigured()) {
      return this.fallback.generateLandingPage(brief, variationSeed);
    }

    const prompt = [
      'You are an admissions marketing copywriter for Connected University.',
      'Return ONLY valid JSON with keys: headline, subheadline, overview, eventDetails, highlights (array of 3 strings), callToAction, disclaimer.',
      'Never promise guaranteed admission, employment, salaries, or outcomes.',
      `Event: ${brief.title} (${brief.event_type})`,
      `Program: ${brief.program}`,
      `Date/Time: ${brief.event_date} at ${brief.event_time}`,
      `Audience: ${brief.target_audience}`,
      `Variation seed: ${variationSeed}`,
    ].join('\n');

    const json = await this.callGeminiJson(prompt);
    return {
      headline: String(json.headline || brief.title),
      subheadline: String(json.subheadline || ''),
      overview: String(json.overview || ''),
      eventDetails: String(json.eventDetails || `${brief.event_date} at ${brief.event_time}`),
      highlights: Array.isArray(json.highlights) ? json.highlights.map(String).slice(0, 5) : [],
      callToAction: String(json.callToAction || 'Reserve Your Spot'),
      disclaimer: String(
        json.disclaimer ||
          'Connected University evaluates all applicants holistically without guaranteeing outcomes.'
      ),
    };
  }

  async generateRegistrationForm(brief, variationSeed = 0) {
    if (!this.isConfigured()) {
      return this.fallback.generateRegistrationForm(brief, variationSeed);
    }

    const fallbackForm = await this.fallback.generateRegistrationForm(brief, variationSeed);
    const prompt = [
      'You are designing an event registration form for Connected University.',
      'Return ONLY valid JSON with keys: title, description, submitLabel, emailConsentText.',
      'Never promise guaranteed admission or outcomes.',
      `Event: ${brief.title} (${brief.event_type}) for ${brief.program}`,
      `Date/Time: ${brief.event_date} at ${brief.event_time}`,
    ].join('\n');

    const json = await this.callGeminiJson(prompt);
    return {
      ...fallbackForm,
      title: String(json.title || fallbackForm.title),
      description: String(json.description || fallbackForm.description),
      submitLabel: String(json.submitLabel || fallbackForm.submitLabel),
      emailConsentRequired: true,
      emailConsentText: String(json.emailConsentText || fallbackForm.emailConsentText),
    };
  }
}
