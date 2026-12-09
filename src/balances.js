/**
 * SPDX-FileCopyrightText: 2026 Nextcloud GmbH and Nextcloud contributors
 * SPDX-FileCopyrightText: 2026 Akshay Rao
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

// Port of CospendService::getCrossProjectBalances() from the Cospend fork (up to 2026.10.x).
// It reads the per-project balances Cospend already computed, so "only consider past bills"
// and every other balance rule stays Cospend's.

import { normalizeCurrency } from './currency.js'

const THRESHOLD = 0.01

/**
 * Stable key for a person across projects: the Nextcloud user id when the member has one,
 * otherwise the lower-cased name with spaces turned into dashes.
 *
 * @param {object} member a Cospend member
 * @return {string}
 */
export function getPersonKey(member) {
	const userId = String(member?.userid ?? '')
	if (userId !== '') {
		return 'user=' + userId
	}
	return 'name=' + String(member?.name ?? '').trim().toLowerCase().replaceAll(' ', '-')
}

/**
 * Archived projects carry a timestamp. While an archive toggle is in flight Cospend sets
 * -1 (being unarchived) or 0 (being archived) until the server answers.
 *
 * @param {object} project a Cospend project
 * @return {boolean}
 */
export function isArchived(project) {
	const ts = project?.archived_ts
	return ts !== null && ts !== undefined && ts !== -1
}

/**
 * @param {object} context the pluginContext Cospend passes to plugin elements
 * @param {string} userId the current user's id
 * @param {string} noCurrencyLabel label for projects without a currency
 * @return {{currencyTotals: Array, personBalances: Array, summary: object}}
 */
export function computeCrossProjectBalances(context, userId, noCurrencyLabel) {
	const currencyTotals = {}
	const personBalances = {}

	for (const project of Object.values(context?.projects ?? {})) {
		// the server-side version only looked at local projects
		if (project.federated === true || isArchived(project)) {
			continue
		}
		const projectId = project.id
		const projectName = project.name
		const projectCurrency = normalizeCurrency(project.currencyname) || noCurrencyLabel

		currencyTotals[projectCurrency] ??= {
			currency: projectCurrency,
			totalOwed: 0,
			totalOwedTo: 0,
			netBalance: 0,
		}

		const balances = project.balance ?? {}
		const members = Object.values(context.members?.[projectId] ?? {})
		const me = members.find((m) => m.userid === userId)
		if (!me) {
			continue
		}

		for (const member of members) {
			if (member.id === me.id || !(member.activated ?? true)) {
				continue
			}
			const memberBalance = Number(balances[String(member.id)] ?? 0)
			if (Math.abs(memberBalance) <= THRESHOLD) {
				continue
			}

			const personKey = getPersonKey(member)
			personBalances[personKey] ??= {
				personKey,
				member: {
					name: String(member.name ?? 'Unknown'),
					userid: member.userid || null,
					id: member.id,
				},
				currencyBalances: {},
				projects: [],
			}
			const person = personBalances[personKey]
			person.currencyBalances[projectCurrency] ??= {
				currency: projectCurrency,
				totalBalance: 0,
				projects: [],
			}
			person.currencyBalances[projectCurrency].totalBalance += memberBalance
			person.currencyBalances[projectCurrency].projects.push({ projectId, projectName, balance: memberBalance })
			person.projects.push({ projectId, projectName, currency: projectCurrency, balance: memberBalance })

			if (memberBalance > 0) {
				currencyTotals[projectCurrency].totalOwed += memberBalance
			} else {
				currencyTotals[projectCurrency].totalOwedTo += Math.abs(memberBalance)
			}
		}
	}

	const summary = {}
	for (const totals of Object.values(currencyTotals)) {
		totals.netBalance = totals.totalOwedTo - totals.totalOwed
		summary[totals.currency] = { currency: totals.currency, owed: [], owedTo: [] }
	}
	for (const person of Object.values(personBalances)) {
		for (const [currency, currencyBalance] of Object.entries(person.currencyBalances)) {
			const balance = currencyBalance.totalBalance
			if (balance > THRESHOLD) {
				summary[currency].owed.push({ member: person.member, amount: balance })
			} else if (balance < -THRESHOLD) {
				summary[currency].owedTo.push({ member: person.member, amount: Math.abs(balance) })
			}
		}
	}

	return {
		currencyTotals: Object.values(currencyTotals),
		personBalances: Object.values(personBalances),
		summary,
	}
}
