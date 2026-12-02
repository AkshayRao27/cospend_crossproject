<!--
  - SPDX-FileCopyrightText: 2026 Nextcloud GmbH and Nextcloud contributors
  - SPDX-FileCopyrightText: 2026 Akshay Rao
  - SPDX-License-Identifier: AGPL-3.0-or-later
-->
<!--
	Section in Cospend's settings dialog. Ported from the "Cumulative balances" section the Cospend
	fork had in CospendSettingsDialog.vue (up to 2026.10.x), with the same option keys.
-->
<template>
	<div class="crossproject-settings">
		<div class="infos">
			<label>{{ t('cospend_crossproject', 'Cumulative balances view customisation') }}</label>
		</div>
		<div class="cumulative-settings-fields">
			<NcSelect
				:model-value="displayOrderOptions[options.showSummaryFirst ? 'summary' : 'people']"
				:input-label="t('cospend_crossproject', 'First section')"
				:options="Object.values(displayOrderOptions)"
				:no-wrap="true"
				:clearable="false"
				@update:model-value="save({ showSummaryFirst: ($event?.value ?? 'summary') === 'summary' })" />
			<NcSelect
				:model-value="hideProjectsVisibilityOptions[options.hideProjectsByDefault ? 'hide' : 'show']"
				:input-label="t('cospend_crossproject', 'Project details')"
				:options="Object.values(hideProjectsVisibilityOptions)"
				:no-wrap="true"
				:clearable="false"
				@update:model-value="save({ hideProjectsByDefault: ($event?.value ?? 'hide') === 'hide' })" />
			<div class="infos">
				<label>{{ t('cospend_crossproject', 'Sort options') }}</label>
			</div>
			<NcSelect
				:model-value="personSortByOptions[options.personSortBy] ?? personSortByOptions.balance"
				:input-label="t('cospend_crossproject', 'Sort balances by people by')"
				:options="Object.values(personSortByOptions)"
				:no-wrap="true"
				:clearable="false"
				@update:model-value="onPersonSortByChange($event?.value ?? 'balance')" />
			<NcSelect
				:model-value="sortOrderOptions[options.personSortOrder] ?? sortOrderOptions.desc"
				:input-label="t('cospend_crossproject', 'Sort order')"
				:options="Object.values(sortOrderOptions)"
				:no-wrap="true"
				:clearable="false"
				@update:model-value="save({ personSortBy: options.personSortBy, personSortOrder: $event?.value ?? 'desc' })" />
			<NcSelect
				:model-value="summarySortByOptions[options.summarySortBy] ?? summarySortByOptions.amount"
				:input-label="t('cospend_crossproject', 'Sort summary by')"
				:options="Object.values(summarySortByOptions)"
				:no-wrap="true"
				:clearable="false"
				@update:model-value="onSummarySortByChange($event?.value ?? 'amount')" />
			<NcSelect
				:model-value="sortOrderOptions[options.summarySortOrder] ?? sortOrderOptions.desc"
				:input-label="t('cospend_crossproject', 'Sort order')"
				:options="Object.values(sortOrderOptions)"
				:no-wrap="true"
				:clearable="false"
				@update:model-value="save({ summarySortBy: options.summarySortBy, summarySortOrder: $event?.value ?? 'desc' })" />
		</div>
	</div>
</template>

<script>
import NcSelect from '@nextcloud/vue/components/NcSelect'
import { showError } from '@nextcloud/dialogs'
import { translate as t } from '@nextcloud/l10n'

import { APP_ID, getOptions, saveOptions } from '../store.js'

export default {
	name: 'SettingsSection',

	components: {
		NcSelect,
	},

	props: {
		projectId: {
			type: String,
			default: null,
		},
		pluginContext: {
			type: Object,
			default: null,
		},
	},

	data() {
		return {
			options: getOptions(),
			displayOrderOptions: {
				summary: { value: 'summary', label: t(APP_ID, 'Balance summary') },
				people: { value: 'people', label: t(APP_ID, 'Balances by people') },
			},
			hideProjectsVisibilityOptions: {
				hide: { value: 'hide', label: t(APP_ID, 'Collapse by default') },
				show: { value: 'show', label: t(APP_ID, 'Expand by default') },
			},
			personSortByOptions: {
				balance: { value: 'balance', label: t(APP_ID, 'Balance amount') },
				name: { value: 'name', label: t(APP_ID, 'Name') },
				currency: { value: 'currency', label: t(APP_ID, 'Currency') },
			},
			summarySortByOptions: {
				amount: { value: 'amount', label: t(APP_ID, 'Amount') },
				currency: { value: 'currency', label: t(APP_ID, 'Currency') },
			},
			sortOrderOptions: {
				desc: { value: 'desc', label: t(APP_ID, 'Descending') },
				asc: { value: 'asc', label: t(APP_ID, 'Ascending') },
			},
		}
	},

	methods: {
		save(values) {
			saveOptions(values).catch((error) => {
				console.error(error)
				showError(t(APP_ID, 'Failed to save option values'))
			})
		},
		// a new sort key starts in its natural order: largest balances first, names A to Z
		onPersonSortByChange(sortBy) {
			this.save({ personSortBy: sortBy, personSortOrder: sortBy === 'balance' ? 'desc' : 'asc' })
		},
		onSummarySortByChange(sortBy) {
			this.save({ summarySortBy: sortBy, summarySortOrder: sortBy === 'amount' ? 'desc' : 'asc' })
		},
	},
}
</script>

<style scoped lang="scss">
.crossproject-settings {
	.infos {
		margin: 8px 0;
	}

	.cumulative-settings-fields {
		display: flex;
		flex-direction: column;
		gap: 8px;
	}
}
</style>
