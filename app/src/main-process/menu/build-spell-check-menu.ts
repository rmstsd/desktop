import { app } from 'electron'
import type { ISpellingSuggestions, SpellingAction } from '../../lib/ipc-shared'

function getLanguageOption(session: Electron.Session) {
  // macOS manages spell-checking languages through the system settings.
  return __DARWIN__
    ? null
    : getSpellCheckLanguageMenuItemOptions(
        app.getLocale(),
        session.getSpellCheckerLanguages(),
        session.availableSpellCheckerLanguages
      )
}

export function getSpellingSuggestions(
  contents: Electron.WebContents,
  params: Electron.ContextMenuParams
): ISpellingSuggestions {
  // Electron reports DIP coordinates, whereas the DOM uses CSS pixels.
  const zoom = contents.getZoomFactor()
  return {
    x: params.x / zoom,
    y: params.y / zoom,
    word: params.misspelledWord,
    suggestions: params.dictionarySuggestions,
    languageLabel: getLanguageOption(contents.session)?.label,
  }
}

export function applySpellingAction(
  contents: Electron.WebContents,
  action: SpellingAction
) {
  switch (action.type) {
    case 'replace':
      contents.replaceMisspelling(action.suggestion)
      break
    case 'add':
      contents.session.addWordToSpellCheckerDictionary(action.word)
      break
    case 'switch-language': {
      const option = getLanguageOption(contents.session)
      if (option) contents.session.setSpellCheckerLanguages(option.languages)
      break
    }
  }
}

interface ISpellCheckMenuItemOption {
  /**
   * Dynamic label based on spellchecker's state
   */
  readonly label: string

  /**
   * An array with languages to set spellchecker
   */
  readonly languages: string[]
}

export const SpellcheckEnglishLabel = '使用英语检查拼写'
export const SpellcheckSystemLabel = '使用系统语言检查拼写'

/**
 * Method to get a menu item options to give user the choice to use English or
 * their system language.
 *
 * If system language is english or it's not part of the available languages,
 * it returns null. If spellchecker is not set to english, it returns options
 * that can set it to English. If spellchecker is set to english, it returns
 * the options that can set it to their system language.
 *
 * @param userLanguageCode Language code based on user's locale.
 * @param spellcheckLanguageCodes An array of language codes the spellchecker
 * is enabled for.
 * @param availableSpellcheckLanguages An array which consists of all available
 * spellchecker languages.
 */
export function getSpellCheckLanguageMenuItemOptions(
  userLanguageCode: string,
  spellcheckLanguageCodes: string[],
  availableSpellcheckLanguages: string[]
): ISpellCheckMenuItemOption | null {
  const englishLanguageCode = 'en-US'

  if (
    (userLanguageCode === englishLanguageCode &&
      spellcheckLanguageCodes.includes(englishLanguageCode)) ||
    !availableSpellcheckLanguages.includes(userLanguageCode)
  ) {
    return null
  }

  const languageCode =
    spellcheckLanguageCodes.includes(englishLanguageCode) &&
    !spellcheckLanguageCodes.includes(userLanguageCode)
      ? userLanguageCode
      : englishLanguageCode

  const label =
    languageCode === englishLanguageCode
      ? SpellcheckEnglishLabel
      : SpellcheckSystemLabel

  return {
    label,
    languages: [languageCode],
  }
}
