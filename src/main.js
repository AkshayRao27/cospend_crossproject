/**
 * SPDX-FileCopyrightText: 2026 Nextcloud GmbH and Nextcloud contributors
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

import { subscribe } from '@nextcloud/event-bus'
import { translate } from '@nextcloud/l10n'

import { APP_ID, PLUGIN_ID, store } from './store.js'

// mdi swap-horizontal
const ICON = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path fill="currentColor" d="M21,9L17,5V8H10V10H17V13M7,11L3,15L7,19V16H14V14H7V11Z"/></svg>'

// The components weigh about 2 MB, so they load in their own chunk: right away when the view
// opens, otherwise once the page is idle so the settings section is ready too. Cospend renders
// the element tags before they are defined and upgrades them when the chunk arrives.
let elementsLoading = null
function loadElements() {
	elementsLoading ??= import('./elements.js').catch((error) => {
		console.error('[cospend_crossproject] failed to load the plugin components', error)
		// let the next attempt (opening the view again) retry
		elementsLoading = null
	})
	return elementsLoading
}
if (window.requestIdleCallback) {
	window.requestIdleCallback(() => loadElements(), { timeout: 5000 })
} else {
	setTimeout(loadElements, 2000)
}

const t = (text, vars) => translate(APP_ID, text, vars)

const plugin = {
	id: PLUGIN_ID,
	appId: APP_ID,
	apiVersion: 1,
	contexts: ['user'],
	entryPoints: {
		navItem: {
			id: 'crossproject-balances',
			name: t('Cross-project balances'),
			icon: ICON,
			order: 10,
			view: 'cospend-plugin-crossproject-main',
			listView: 'cospend-plugin-crossproject-list',
		},
		settingsSection: {
			id: 'crossproject-settings',
			name: t('Cumulative balances'),
			icon: ICON,
			view: 'cospend-plugin-crossproject-settings',
		},
	},
}

if (window.OCA?.Cospend?.registerPlugin) {
	window.OCA.Cospend.registerPlugin(plugin)
} else {
	window.OCA = window.OCA ?? {}
	window.OCA.Cospend ??= {}
	window.OCA.Cospend.plugins ??= []
	window.OCA.Cospend.plugins.push(plugin)
}

// Leaving the view drops the selected person, as closing the old built-in view did
subscribe('cospend:app-view-changed', ({ pluginId, active }) => {
	if (pluginId !== PLUGIN_ID) {
		return
	}
	if (active) {
		loadElements()
	} else {
		store.selectedPerson = null
	}
})
