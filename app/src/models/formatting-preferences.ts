const localeCountryCode =
  new URL(location.href).hash.match(/lc=([A-Z]{2})/)?.[1] ?? null

// Sourced from https://en.wikipedia.org/wiki/Decimal_separator
const decimalPointCountries = [
  'AU', // Australia
  'BS', // Bahamas, The
  'BD', // Bangladesh
  'BW', // Botswana
  // British West Indies - No single ISO code (historical region, now multiple countries)
  // Copilot expanded it to the following country codes
  ...[
    'AI', // Anguilla (British Overseas Territory)
    'AG', // Antigua and Barbuda
    'BS', // Bahamas
    'BB', // Barbados
    'BM', // Bermuda (British Overseas Territory)
    'VG', // British Virgin Islands (British Overseas Territory)
    'KY', // Cayman Islands (British Overseas Territory)
    'DM', // Dominica
    'GD', // Grenada
    'JM', // Jamaica
    'MS', // Montserrat (British Overseas Territory)
    'KN', // Saint Kitts and Nevis
    'LC', // Saint Lucia
    'VC', // Saint Vincent and the Grenadines
    'TT', // Trinidad and Tobago
    'TC', // Turks and Caicos Islands (British Overseas Territory)
    'GY', // Guyana (formerly British Guiana)
    'BZ', // Belize (formerly British Honduras)
  ],
  'KH', // Cambodia
  'CA', // Canada
  'CN', // China
  'CY', // Cyprus
  'DO', // Dominican Republic
  'EG', // Egypt
  'SV', // El Salvador
  'ET', // Ethiopia
  'GH', // Ghana
  'GT', // Guatemala
  'GY', // Guyana
  'HN', // Honduras
  'HK', // Hong Kong
  'IN', // India
  'IE', // Ireland
  'IL', // Israel
  'JM', // Jamaica
  'JP', // Japan
  'JO', // Jordan
  'KE', // Kenya
  'KP', // Korea, North
  'KR', // Korea, South
  'LY', // Libya
  'LI', // Liechtenstein
  'MO', // Macau
  'MY', // Malaysia
  'MV', // Maldives
  'MT', // Malta
  'MX', // Mexico
  'MM', // Myanmar
  'NA', // Namibia
  'NP', // Nepal
  'NZ', // New Zealand
  'NI', // Nicaragua
  'NG', // Nigeria
  'PK', // Pakistan
  'PA', // Panama
  'PH', // Philippines
  'RW', // Rwanda
  'QA', // Qatar
  'SA', // Saudi Arabia
  'SG', // Singapore
  'SO', // Somalia
  'LK', // Sri Lanka
  'CH', // Switzerland
  'SY', // Syria
  'TW', // Taiwan
  'TZ', // Tanzania
  'TH', // Thailand
  'UG', // Uganda
  'AE', // United Arab Emirates
  'GB', // United Kingdom
  'US', // United States
]

// Source: https://docs.oracle.com/cd/E19455-01/806-0169/overview-9/index.html
const commaDigitGroupingCountries = ['US', 'GB', 'TH']
const spaceDigitGroupingCountries = ['CA', 'DK', 'FI', 'SE', 'FR', 'DE']
const dotDigitGroupingCountries = ['IT', 'NO', 'ES']

function prefersDecimalPoint(): boolean {
  return (
    localeCountryCode == null ||
    decimalPointCountries.includes(localeCountryCode)
  )
}

function preferredThousandsSeparator(): INumberFormat['thousandsSeparator'] {
  if (localeCountryCode === null) {
    return ''
  }

  if (commaDigitGroupingCountries.includes(localeCountryCode)) {
    return ','
  }

  if (spaceDigitGroupingCountries.includes(localeCountryCode)) {
    return ' '
  }

  if (dotDigitGroupingCountries.includes(localeCountryCode)) {
    return '.'
  }

  // Default to no digit grouping because some locales (e.g. India) use digit
  // grouping sizes that we can't handle right now and I suppose it's better to
  // show ungrouped numbers than incorrectly grouped ones.
  return ''
}

/**
 * Configuration for number formatting with separate thousands and decimal
 * separator characters.
 */
export interface INumberFormat {
  readonly thousandsSeparator: ',' | '.' | ' ' | ''
  readonly decimalSeparator: ',' | '.'
  readonly maximumFractionDigits?: number
}

/**
 * All valid number format configurations with their preview strings.
 *
 * Excludes configurations where the thousands and decimal separator are the
 * same character.
 */
export const numberFormats: ReadonlyArray<INumberFormat> = [
  { thousandsSeparator: '', decimalSeparator: '.' },
  { thousandsSeparator: '', decimalSeparator: ',' },
  { thousandsSeparator: ',', decimalSeparator: '.' },
  { thousandsSeparator: '.', decimalSeparator: ',' },
  { thousandsSeparator: ' ', decimalSeparator: '.' },
  { thousandsSeparator: ' ', decimalSeparator: ',' },
]

export const defaultNumberFormat: INumberFormat = {
  thousandsSeparator: preferredThousandsSeparator(),
  decimalSeparator: prefersDecimalPoint() ? '.' : ',',
}

const numberFormatKey = 'numberFormat'

/** Get the user's preferred number format from localStorage. */
export function getNumberFormatPreference(): INumberFormat {
  const key = localStorage.getItem(numberFormatKey)
  return key ? numberFormatFromKey(key) : defaultNumberFormat
}

/** Set the user's preferred number format in localStorage. */
export function setNumberFormatPreference(format: INumberFormat): void {
  localStorage.setItem(numberFormatKey, numberFormatToKey(format))
}

/**
 * Serialize a number format to a stable string key for use in select elements
 * and localStorage.
 */
export function numberFormatToKey(fmt: INumberFormat): string {
  return `${fmt.thousandsSeparator}|${fmt.decimalSeparator}`
}

/**
 * Deserialize a number format key back to an INumberFormat, returning the
 * default if the key is invalid.
 */
export function numberFormatFromKey(key: string): INumberFormat {
  const match = numberFormats.find(n => numberFormatToKey(n) === key)
  return match ?? defaultNumberFormat
}
