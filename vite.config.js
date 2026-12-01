/**
 * SPDX-FileCopyrightText: 2026 Nextcloud GmbH and Nextcloud contributors
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */
import { createAppConfig } from '@nextcloud/vite-config'

export default createAppConfig({ plugin: 'src/main.js' }, {
	inlineCSS: false,
	appName: 'cospend_crossproject',
	// a single entry gets no code splitting by default; main.js lazy-loads the components
	codeSplitting: true,
	config: {
		build: {
			cssCodeSplit: true,
			chunkSizeWarningLimit: 2500,
		},
	},
})
