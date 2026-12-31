import { config } from '../../config.js';
import { LLMGenerator } from './llmGenerator.js';
import { TemplateGenerator } from './templateGenerator.js';

export function getContentGenerator(requestedProvider = config.aiProvider) {
  const provider = String(requestedProvider || 'template').toLowerCase();
  if (provider === 'gemini' || provider === 'llm') {
    const llm = new LLMGenerator({
      apiKey: config.geminiApiKey,
      model: config.geminiModel,
    });
    if (llm.isConfigured()) {
      return llm;
    }
  }
  return new TemplateGenerator();
}

export function getGeneratorStatus() {
  const geminiConfigured = Boolean(config.geminiApiKey && config.geminiApiKey.trim().length > 0);
  const activeProvider =
    (config.aiProvider === 'gemini' || config.aiProvider === 'llm') && geminiConfigured
      ? 'gemini'
      : 'template';

  return {
    configuredProvider: config.aiProvider,
    activeProvider,
    geminiConfigured,
    geminiModel: config.geminiModel,
    availableProviders: [
      {
        id: 'template',
        name: 'TemplateGenerator (Offline)',
        available: true,
        description: 'Deterministic, fast, zero-dependency generator using Connected University templates.',
      },
      {
        id: 'gemini',
        name: 'LLMGenerator (Gemini API)',
        available: geminiConfigured,
        description: geminiConfigured
          ? `Connected to Gemini (${config.geminiModel}).`
          : 'Requires GEMINI_API_KEY in server environment variables.',
      },
    ],
  };
}
