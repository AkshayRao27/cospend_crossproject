/**
 * SPDX-FileCopyrightText: 2026 Nextcloud GmbH and Nextcloud contributors
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

// The components, kept out of the script Cospend loads on every page; main.js imports this lazily.

import { defineCustomElement } from 'vue'
import { translate, translatePlural } from '@nextcloud/l10n'

import BalanceList from './components/BalanceList.vue'
import SettlementView from './components/SettlementView.vue'
import SettingsSection from './components/SettingsSection.vue'

const elementOptions = {
	// light DOM, so Nextcloud's and @nextcloud/vue's document styles apply
	shadowRoot: false,
	props: ['projectId', 'pluginContext'],
	configureApp(app) {
		app.config.globalProperties.t = translate
		app.config.globalProperties.n = translatePlural
	},
}

function define(tag, component) {
	if (!customElements.get(tag)) {
		customElements.define(tag, defineCustomElement(component, elementOptions))
	}
}

define('cospend-plugin-crossproject-main', SettlementView)
define('cospend-plugin-crossproject-list', BalanceList)
define('cospend-plugin-crossproject-settings', SettingsSection)
