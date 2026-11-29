import type { TranslationMessageKey } from './zh'

export const en = {
  'activity.translation': 'Translation',

  'translation.panel': 'Translation panel',
  'translation.title': 'Translation',
  'translation.close': 'Close translation panel',
  'translation.selectModel': 'Select model',
  'translation.moreActions': 'More actions',
  'translation.setupHint': 'Add and complete a configuration in Settings → AI Services first.',
  'translation.noEnabledHint':
    'All AI profiles are disabled. Enable one in Settings → AI Services.',
  'translation.incompleteHint':
    'The selected AI service is missing a Base URL, API key or model. Complete it in Settings.',
  'translation.result': 'Translation',
  'translation.translating': 'Translating…',
  'translation.selectionHint': 'Select text in the reader to see its translation.',
  'translation.configHint':
    'Configure a Base URL, API key and model in Settings → AI Services first',
  'translation.error.environment': 'The AI service is not available in this environment',
  'translation.error.translate': 'Translation failed. Please try again.',
  'translation.error.tooLong': 'The selected text is too long (maximum {max} characters)',
  'translation.error.activate': 'Could not start the translation process. Please try again.'
} satisfies Record<TranslationMessageKey, string>
