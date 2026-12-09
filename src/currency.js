/**
 * SPDX-FileCopyrightText: 2026 Akshay Rao
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

// Cospend lets each project name its currency freely, so the same money can be "EUR", "Euro" or "€".
// A name that can only mean one currency becomes its ISO 4217 code. Anything else is kept as typed:
// "$" alone is used by some 30 currencies, and adding Australian dollars to US dollars would be wrong.

const tables = new Map()

function defaultLocales() {
	const candidates = ['en', globalThis.document?.documentElement?.lang, globalThis.navigator?.language]
	return [...new Set(candidates.filter((l) => {
		try {
			return Boolean(l) && Intl.getCanonicalLocales(l).length > 0
		} catch {
			return false
		}
	}))]
}

function currencyPart(locale, code, currencyDisplay, count) {
	return new Intl.NumberFormat(locale, { style: 'currency', currency: code, currencyDisplay })
		.formatToParts(count).find((p) => p.type === 'currency')?.value
}

// built on first use only: about 300 currencies times a few formats per locale
function table(locales) {
	const key = locales.join(',')
	if (!tables.has(key)) {
		const codes = new Set(Intl.supportedValuesOf('currency'))
		const aliases = new Map()
		const add = (alias, code) => {
			const k = alias?.trim().toLowerCase()
			if (!k || k === code.toLowerCase()) {
				return
			}
			if (!aliases.has(k)) {
				aliases.set(k, new Set())
			}
			aliases.get(k).add(code)
		}
		for (const locale of locales) {
			const names = new Intl.DisplayNames([locale], { type: 'currency' })
			for (const code of codes) {
				add(names.of(code), code)
				for (const display of ['symbol', 'narrowSymbol', 'name']) {
					add(currencyPart(locale, code, display, 1), code)
					add(currencyPart(locale, code, display, 2), code)
				}
			}
		}
		tables.set(key, { codes, aliases })
	}
	return tables.get(key)
}

/**
 * @param {string} name a project's currency name as typed in Cospend
 * @param {Array<string>} locales languages whose currency names and symbols are recognised
 * @return {string} the ISO 4217 code when the name can only mean one currency, otherwise the trimmed name
 */
export function normalizeCurrency(name, locales = defaultLocales()) {
	const trimmed = String(name ?? '').trim()
	if (!trimmed) {
		return ''
	}
	const upper = trimmed.toUpperCase()
	if (/^[A-Z]{3}$/.test(upper) && Intl.supportedValuesOf('currency').includes(upper)) {
		return upper
	}
	const matches = table(locales).aliases.get(trimmed.toLowerCase())
	return matches?.size === 1 ? [...matches][0] : trimmed
}
