/**
 * SPDX-FileCopyrightText: 2026 Nextcloud GmbH and Nextcloud contributors
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import { reactive } from 'vue'
import axios from '@nextcloud/axios'
import { generateUrl } from '@nextcloud/router'

export const APP_ID = 'cospend_crossproject'
export const PLUGIN_ID = 'crossproject'

// The settings are stored where the Cospend fork kept them (Cospend's user options), so
// values saved before the move to a plugin keep working without a migration.
const DEFAULTS = {
	showSummaryFirst: true,
	hideProjectsByDefault: true,
	personSortBy: 'balance',
	personSortOrder: 'desc',
	summarySortBy: 'amount',
	summarySortOrder: 'desc',
}
const BOOLEAN_KEYS = ['showSummaryFirst', 'hideProjectsByDefault']

// Cospend hands user options over as strings ('0'/'1'); a plain truthiness check would read '0' as on
function parseOption(key, value) {
	if (value === undefined || value === null || value === '') {
		return DEFAULTS[key]
	}
	if (BOOLEAN_KEYS.includes(key)) {
		return value === true || value === '1' || value === 1
	}
	return String(value)
}

function readInitialOptions() {
	const state = window.OCA?.Cospend?.state ?? {}
	const options = {}
	for (const key of Object.keys(DEFAULTS)) {
		options[key] = parseOption(key, state[key])
	}
	return options
}

// shared by the list and main elements: both are defined from this one bundle, so they share this module
export const store = reactive({
	options: null,
	// snapshot of the person picked in the list, taken at selection time so that a balance refresh
	// does not reset a settlement form the user is filling in
	selectedPerson: null,
})

export function getOptions() {
	if (store.options === null) {
		store.options = readInitialOptions()
	}
	return store.options
}

/**
 * @param {object} values key => value, booleans are stored as '1'/'0'
 * @return {Promise}
 */
export function saveOptions(values) {
	const options = getOptions()
	const stored = {}
	for (const [key, value] of Object.entries(values)) {
		options[key] = value
		stored[key] = typeof value === 'boolean' ? (value ? '1' : '0') : value
	}
	return axios.put(generateUrl('/apps/cospend/option-values'), { options: stored })
}
