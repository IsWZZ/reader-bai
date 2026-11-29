import type { LocaleMessages } from './types'

export const en = {
  'common.saved': 'Saved',
  'common.saving': 'Saving…',
  'common.loading': 'Loading…',
  'common.save': 'Save',
  'common.cancel': 'Cancel',
  'common.edit': 'Edit',
  'common.delete': 'Delete',
  'common.close': 'Close',
  'common.uncategorized': 'Uncategorized',
  'common.untitledProfile': 'Untitled profile',
  'common.chooseFolder': 'Choose folder',
  'common.resetDefault': 'Reset to default',

  'settings.title': 'Settings',
  'settings.section.basic': 'General',
  'settings.section.libraryStorage': 'Storage',
  'settings.section.ai': 'AI Services',
  'settings.section.uninstall': 'Uninstall',
  'settings.basic.appearance.title': 'Appearance',
  'settings.basic.theme.light': 'Light',
  'settings.basic.theme.dark': 'Dark',
  'settings.basic.language.title': 'Language',
  'settings.basic.language.label': 'Interface language',
  'settings.library.title': 'Library storage location',
  'settings.library.description':
    'Newly imported PDFs are copied here and the originals stay in place. Existing papers keep their current paths.',
  'settings.library.directoryLabel': 'Storage directory',
  'settings.library.removeNote':
    'Removing a paper from the library only deletes its record; files in this directory are kept.',
  'settings.basic.analysis.title': 'Paper metadata analysis',
  'settings.basic.analysis.description':
    'Read the first pages to extract authors, DOI, venue, abstract, and more into the library.',
  'settings.basic.analysis.toggle': 'Analyze automatically after import',
  'settings.basic.analysis.hint':
    'Requires an AI profile. Only the first pages are sent to the model, and the DOI or title is looked up on Crossref.',
  'settings.library.error.pickerUnavailable':
    'Folder selection is not available in this environment',
  'settings.library.error.pickerFailed': 'Could not choose a folder',
  'settings.storage.title': 'Clear cache',
  'settings.storage.description':
    'Clears the Chromium web cache, code cache and DNS cache. Library, annotations, settings and API keys are not deleted.',
  'settings.storage.clear': 'Clear cache',
  'settings.storage.clearing': 'Clearing…',
  'settings.storage.cleared': 'Cache cleared',
  'settings.storage.note':
    'After clearing, offline page resources are fetched again on the next load.',
  'settings.storage.error.unavailable': 'Cache clearing is not available in this environment',
  'settings.storage.error.failed': 'Could not clear the cache',
  'settings.uninstall.title': 'Uninstall',
  'settings.uninstall.action': 'Uninstall and delete data',
  'settings.uninstall.working': 'Deleting…',
  'settings.uninstall.error.unavailable': 'Uninstalling is not available in this environment',
  'settings.uninstall.error.failed': 'Could not uninstall the app. Please try again',
  'settings.uninstall.confirm.title': 'Uninstall and delete data',
  'settings.uninstall.confirm.description':
    'This permanently deletes local paper copies, all annotations, settings and API keys. Original PDFs are kept. The app will quit when finished, and this cannot be undone.',
  'settings.uninstall.confirm.action': 'Uninstall and delete',
  'aiSetup.title': 'Welcome to reader-bai',
  'aiSetup.description':
    'reader-bai relies on an AI service. Add and enable a usable model first, then save to start using the app.',
  'aiSetup.deepseekHint': 'Supported providers',
  'aiSetup.deepseekLink': 'Open the DeepSeek platform',
  'settings.ai.title': 'AI Services',
  'settings.ai.description':
    'Save multiple AI service configurations and pick one from the translation panel. OpenAI-compatible and Anthropic Messages APIs are supported.',
  'settings.ai.plaintextWarning':
    'System secure storage is unavailable. API keys will be saved as plaintext in the local settings file.',
  'settings.ai.noBaseUrl': 'Base URL not set',
  'settings.ai.inUse': 'In use',
  'settings.ai.disabled': 'Disabled',
  'settings.ai.disable': 'Disable',
  'settings.ai.enable': 'Enable',
  'settings.ai.add': 'Add model',
  'settings.ai.editTitle': 'Edit model',
  'settings.ai.provider.openai': 'OpenAI compatible',
  'settings.ai.provider.anthropic': 'Anthropic',
  'settings.ai.form.provider': 'API format',
  'settings.ai.form.providerHint':
    'OpenAI-compatible uses /chat/completions; Anthropic uses /v1/messages.',
  'settings.ai.form.baseUrl': 'Base URL',
  'settings.ai.form.model': 'Model',
  'settings.ai.form.modelHint': 'Enter the model name from your provider. Translation uses it.',
  'settings.ai.form.apiKey': 'API Key',
  'settings.ai.form.keepKey': 'Leave blank to keep the existing key',
  'settings.ai.form.showKey': 'Show API key',
  'settings.ai.form.hideKey': 'Hide API key',
  'settings.ai.form.keySaved':
    'A key is saved and unavailable to the renderer. Leave this blank to keep it.',
  'settings.ai.form.keyNew':
    'The API key is stored and used only in the main process, encrypted when supported.',
  'settings.ai.error.saveFailed': 'Could not save',
  'settings.ai.error.deleteFailed': 'Could not delete',
  'settings.ai.error.baseUrl': 'Base URL must use HTTPS. Local services may use http://localhost',
  'settings.ai.error.modelRequired': 'Enter a model name',
  'settings.ai.error.keyRequired': 'A new configuration requires an API key',
  'settings.error.read': 'Could not load settings',
  'settings.error.noStorage': 'Settings storage is not available in this environment',
  'settings.error.save': 'Could not save settings',

  'activity.settings': 'Settings'
} satisfies LocaleMessages
