<!--
  - SPDX-FileCopyrightText: 2026 Nextcloud GmbH and Nextcloud contributors
  - SPDX-FileCopyrightText: 2026 Akshay Rao
  - SPDX-License-Identifier: AGPL-3.0-or-later
-->
<!--
	List pane of the plugin view: totals per currency and balances per person across all projects.
	Ported from the Cospend fork's CrossProjectBalanceView.vue (up to 2026.10.x).
-->
<template>
	<div class="cross-project-balances">
		<div class="header">
			<div class="header-content">
				<div class="title-section">
					<h2>{{ t('cospend_crossproject', 'Cumulative Balances') }}</h2>
					<p class="subtitle">
						{{ t('cospend_crossproject', 'Overview of your debts and credits across all projects') }}
					</p>
				</div>
			</div>
		</div>

		<div v-if="loading" class="loading-container">
			<NcLoadingIcon :size="64" />
			<p>{{ t('cospend_crossproject', 'Loading cumulative balances…') }}</p>
		</div>

		<div v-else-if="error" class="error-container">
			<NcEmptyContent :name="t('cospend_crossproject', 'Failed to load balances')">
				<template #icon>
					<AlertCircleIcon />
				</template>
				<template #desc>
					<p>{{ error }}</p>
					<NcButton @click="loadBalances">
						{{ t('cospend_crossproject', 'Retry') }}
					</NcButton>
				</template>
			</NcEmptyContent>
		</div>

		<div v-else-if="balanceData" class="balance-content">
			<!-- Balance Information -->
			<div class="balances-area">
				<!-- Content Sections with Dynamic Ordering
					The order of Summary vs People sections can be controlled via settings.
					Both sections use sorted data based on user preferences.
				-->
				<template v-if="showSummaryFirst">
					<!-- Summary Section (Currency Totals)
						Shows total amounts owed/owing by currency across all projects
						Uses sortedCurrencyTotals computed property for custom ordering
					-->
					<div class="summary-section">
						<div class="section-header">
							<h3>{{ t('cospend_crossproject', 'Summary') }}</h3>
						</div>
						<div v-if="sortedCurrencyTotals && sortedCurrencyTotals.length > 0" class="currency-summaries">
							<div v-for="currencyTotal in sortedCurrencyTotals"
								:key="currencyTotal.currency"
								class="currency-summary">
								<div class="currency-header">
									{{ currencyTotal.currency }}
								</div>
								<div class="summary-cards-compact">
									<div class="summary-card-compact total-owed">
										<div class="card-icon-compact negative">
											<MinusIcon />
										</div>
										<div class="card-content-compact">
											<span class="label">{{ t('cospend_crossproject', 'You owe') }}</span>
											<span class="amount negative">{{ formatCurrency(currencyTotal.totalOwed) }}</span>
										</div>
									</div>
									<div class="summary-card-compact total-owed-to">
										<div class="card-icon-compact positive">
											<PlusIcon />
										</div>
										<div class="card-content-compact">
											<span class="label">{{ t('cospend_crossproject', 'Owed to you') }}</span>
											<span class="amount positive">{{ formatCurrency(currencyTotal.totalOwedTo) }}</span>
										</div>
									</div>
									<div class="summary-card-compact net-balance">
										<div class="card-icon-compact" :class="[currencyTotal.netBalance >= 0 ? 'positive' : 'negative']">
											<EqualsIcon />
										</div>
										<div class="card-content-compact">
											<span class="label">{{ t('cospend_crossproject', 'Net balance') }}</span>
											<span class="amount" :class="[currencyTotal.netBalance >= 0 ? 'positive' : 'negative']">
												{{ formatCurrency(currencyTotal.netBalance) }}
											</span>
										</div>
									</div>
								</div>
							</div>
						</div>
					</div>
					<!-- People Section (Individual Balances)
						Shows balances with each individual person across all projects
						Uses sortedPersonBalances computed property for custom ordering
						Includes settlement functionality for each person
					-->
					<div v-if="balanceData.personBalances && balanceData.personBalances.length > 0" class="person-section">
						<div class="section-header">
							<h3>{{ t('cospend_crossproject', 'Balances by person') }}</h3>
						</div>
						<div class="person-list">
							<div v-for="person in sortedPersonBalances"
								:key="getPersonKey(person)"
								class="person-card">
								<div class="person-header">
									<div class="person-avatar">
										<ColoredAvatar v-if="person.member.userid"
											:user="person.member.userid"
											:size="28" />
										<div v-else class="anonymous-avatar">
											{{ person.member.name.charAt(0).toUpperCase() }}
										</div>
									</div>
									<div class="person-info">
										<h4 class="person-name">
											{{ person.member.name }}
										</h4>
										<div class="currency-balances">
											<template v-for="(currencyBalance, currency) in person.currencyBalances">
												<div v-if="Math.abs(currencyBalance.totalBalance) > 0.01"
													:key="currency"
													class="currency-balance" :class="[currencyBalance.totalBalance < 0 ? 'positive' : 'negative']">
													<span v-if="currencyBalance.totalBalance < 0">
														{{ t('cospend_crossproject', 'Owes you {currency} {amount}', { amount: formatCurrency(Math.abs(currencyBalance.totalBalance)), currency: currency }) }}
													</span>
													<span v-else>
														{{ t('cospend_crossproject', 'You owe {currency} {amount}', { amount: formatCurrency(currencyBalance.totalBalance), currency: currency }) }}
													</span>
												</div>
											</template>
										</div>
									</div>
									<!-- Settlement button in header -->
									<div class="person-actions">
										<NcButton v-if="hasSettleableBalances(person)"
											variant="secondary"
											@click="startSettlement(person)">
											<template #icon>
												<ReimburseIcon />
											</template>
											{{ t('cospend_crossproject', 'Settle') }}
										</NcButton>
									</div>
								</div>

								<div v-if="person.projects && person.projects.length > 1" class="project-breakdown">
									<NcButton variant="tertiary"
										size="small"
										:aria-expanded="isPersonExpanded(getPersonKey(person))"
										@click="togglePersonExpansion(getPersonKey(person))">
										<template #icon>
											<ChevronDownIcon v-if="!isPersonExpanded(getPersonKey(person))" />
											<ChevronUpIcon v-else />
										</template>
										{{ t('cospend_crossproject', 'Show {count} projects', { count: person.projects.length }) }}
									</NcButton>
									<div v-if="isPersonExpanded(getPersonKey(person))" class="project-list">
										<div v-for="project in person.projects"
											:key="project.projectId"
											class="project-item">
											<span class="project-name">{{ project.projectName }}</span>
											<span class="project-currency">{{ project.currency }}</span>
											<span class="project-balance" :class="[project.balance >= 0 ? 'negative' : 'positive']">
												{{ formatCurrency(Math.abs(project.balance)) }}
											</span>
										</div>
									</div>
								</div>
								<div v-else-if="person.projects && person.projects.length === 1" class="project-breakdown">
									<NcButton
										variant="tertiary"
										size="small"
										:aria-expanded="isPersonExpanded(getPersonKey(person))"
										@click="togglePersonExpansion(getPersonKey(person))">
										<template #icon>
											<ChevronDownIcon v-if="!isPersonExpanded(getPersonKey(person))" />
											<ChevronUpIcon v-else />
										</template>
										{{ t('cospend_crossproject', 'Show {count} project', { count: person.projects.length }) }}
									</NcButton>
									<div v-if="isPersonExpanded(getPersonKey(person))" class="project-list">
										<div v-for="project in person.projects"
											:key="project.projectId"
											class="project-item">
											<span class="project-name">{{ project.projectName }}</span>
											<span class="project-currency">{{ project.currency }}</span>
											<span class="project-balance" :class="[project.balance >= 0 ? 'negative' : 'positive']">
												{{ formatCurrency(Math.abs(project.balance)) }}
											</span>
										</div>
									</div>
								</div>
							</div>
						</div>
					</div>
				</template>
				<template v-else>
					<!-- Person balances first -->
					<div v-if="balanceData.personBalances && balanceData.personBalances.length > 0" class="person-section">
						<div class="section-header">
							<h3>{{ t('cospend_crossproject', 'Balances by person') }}</h3>
						</div>
						<div class="person-list">
							<div v-for="person in sortedPersonBalances"
								:key="getPersonKey(person)"
								class="person-card">
								<div class="person-header">
									<div class="person-avatar">
										<ColoredAvatar v-if="person.member.userid"
											:user="person.member.userid"
											:size="28" />
										<div v-else class="anonymous-avatar">
											{{ person.member.name.charAt(0).toUpperCase() }}
										</div>
									</div>
									<div class="person-info">
										<h4 class="person-name">
											{{ person.member.name }}
										</h4>
										<div class="currency-balances">
											<template v-for="(currencyBalance, currency) in person.currencyBalances">
												<div v-if="Math.abs(currencyBalance.totalBalance) > 0.01"
													:key="currency"
													class="currency-balance" :class="[currencyBalance.totalBalance < 0 ? 'positive' : 'negative']">
													<span v-if="currencyBalance.totalBalance < 0">
														{{ t('cospend_crossproject', 'Owes you {currency} {amount}', { amount: formatCurrency(Math.abs(currencyBalance.totalBalance)), currency: currency }) }}
													</span>
													<span v-else>
														{{ t('cospend_crossproject', 'You owe {currency} {amount}', { amount: formatCurrency(currencyBalance.totalBalance), currency: currency }) }}
													</span>
												</div>
											</template>
										</div>
									</div>
									<!-- Settlement Actions in header -->
									<div class="header-actions">
										<NcButton v-if="hasSettleableBalances(person)"
											variant="secondary"
											@click="startSettlement(person)">
											<template #icon>
												<ReimburseIcon />
											</template>
											{{ t('cospend_crossproject', 'Settle') }}
										</NcButton>
									</div>
								</div>
								<div v-if="person.projects && person.projects.length > 1" class="project-breakdown">
									<NcButton
										variant="tertiary"
										size="small"
										:aria-expanded="isPersonExpanded(getPersonKey(person))"
										@click="togglePersonExpansion(getPersonKey(person))">
										<template #icon>
											<ChevronDownIcon v-if="!isPersonExpanded(getPersonKey(person))" />
											<ChevronUpIcon v-else />
										</template>
										{{ t('cospend_crossproject', 'Show {count} projects', { count: person.projects.length }) }}
									</NcButton>
									<div v-if="isPersonExpanded(getPersonKey(person))" class="project-list">
										<div v-for="project in person.projects"
											:key="project.projectId"
											class="project-item">
											<span class="project-name">{{ project.projectName }}</span>
											<span class="project-currency">{{ project.currency }}</span>
											<span class="project-balance" :class="[project.balance >= 0 ? 'negative' : 'positive']">
												{{ formatCurrency(Math.abs(project.balance)) }}
											</span>
										</div>
									</div>
								</div>
								<div v-else-if="person.projects && person.projects.length === 1" class="project-breakdown">
									<NcButton
										variant="tertiary"
										size="small"
										:aria-expanded="isPersonExpanded(getPersonKey(person))"
										@click="togglePersonExpansion(getPersonKey(person))">
										<template #icon>
											<ChevronDownIcon v-if="!isPersonExpanded(getPersonKey(person))" />
											<ChevronUpIcon v-else />
										</template>
										{{ t('cospend_crossproject', 'Show {count} project', { count: person.projects.length }) }}
									</NcButton>
									<div v-if="isPersonExpanded(getPersonKey(person))" class="project-list">
										<div v-for="project in person.projects"
											:key="project.projectId"
											class="project-item">
											<span class="project-name">{{ project.projectName }}</span>
											<span class="project-currency">{{ project.currency }}</span>
											<span class="project-balance" :class="[project.balance >= 0 ? 'negative' : 'positive']">
												{{ formatCurrency(Math.abs(project.balance)) }}
											</span>
										</div>
									</div>
								</div>
							</div>
						</div>
					</div>
					<!-- Then summary -->
					<div class="summary-section">
						<div class="section-header">
							<h3>{{ t('cospend_crossproject', 'Summary') }}</h3>
						</div>
						<div v-if="sortedCurrencyTotals && sortedCurrencyTotals.length > 0" class="currency-summaries">
							<div v-for="currencyTotal in sortedCurrencyTotals"
								:key="currencyTotal.currency"
								class="currency-summary">
								<div class="currency-header">
									{{ currencyTotal.currency }}
								</div>
								<div class="summary-cards-compact">
									<div class="summary-card-compact total-owed">
										<div class="card-icon-compact negative">
											<MinusIcon />
										</div>
										<div class="card-content-compact">
											<span class="label">{{ t('cospend_crossproject', 'You owe') }}</span>
											<span class="amount negative">{{ formatCurrency(currencyTotal.totalOwed) }}</span>
										</div>
									</div>
									<div class="summary-card-compact total-owed-to">
										<div class="card-icon-compact positive">
											<PlusIcon />
										</div>
										<div class="card-content-compact">
											<span class="label">{{ t('cospend_crossproject', 'Owed to you') }}</span>
											<span class="amount positive">{{ formatCurrency(currencyTotal.totalOwedTo) }}</span>
										</div>
									</div>
									<div class="summary-card-compact net-balance">
										<div class="card-icon-compact" :class="[currencyTotal.netBalance >= 0 ? 'positive' : 'negative']">
											<EqualsIcon />
										</div>
										<div class="card-content-compact">
											<span class="label">{{ t('cospend_crossproject', 'Net balance') }}</span>
											<span class="amount" :class="[currencyTotal.netBalance >= 0 ? 'positive' : 'negative']">
												{{ formatCurrency(currencyTotal.netBalance) }}
											</span>
										</div>
									</div>
								</div>
							</div>
						</div>
					</div>
				</template>

				<!-- No balances message -->
				<div v-if="!balanceData.personBalances || balanceData.personBalances.length === 0" class="no-balances">
					<NcEmptyContent :name="t('cospend_crossproject', 'All settled up!')">
						<template #icon>
							<CheckIcon />
						</template>
						<template #desc>
							{{ t('cospend_crossproject', 'You have no outstanding balances across your projects.') }}
						</template>
					</NcEmptyContent>
				</div>
			</div> <!-- End balances-area -->
		</div> <!-- End balance-content -->
	</div>
</template>

<script>
import NcLoadingIcon from '@nextcloud/vue/components/NcLoadingIcon'
import NcEmptyContent from '@nextcloud/vue/components/NcEmptyContent'
import NcButton from '@nextcloud/vue/components/NcButton'

import PlusIcon from 'vue-material-design-icons/Plus.vue'
import MinusIcon from 'vue-material-design-icons/Minus.vue'
import EqualsIcon from 'vue-material-design-icons/Equal.vue'
import CheckIcon from 'vue-material-design-icons/Check.vue'
import AlertCircleIcon from 'vue-material-design-icons/AlertCircle.vue'
import ChevronDownIcon from 'vue-material-design-icons/ChevronDown.vue'
import ChevronUpIcon from 'vue-material-design-icons/ChevronUp.vue'
import ReimburseIcon from './icons/ReimburseIcon.vue'
import ColoredAvatar from './ColoredAvatar.vue'

import { getCurrentUser } from '@nextcloud/auth'
import { translate as t } from '@nextcloud/l10n'
import { emit } from '@nextcloud/event-bus'

import { computeCrossProjectBalances, getPersonKey } from '../balances.js'
import { APP_ID, PLUGIN_ID, getOptions, store } from '../store.js'

export default {
	name: 'BalanceList',

	components: {
		NcLoadingIcon,
		NcEmptyContent,
		NcButton,
		ColoredAvatar,
		PlusIcon,
		MinusIcon,
		EqualsIcon,
		CheckIcon,
		AlertCircleIcon,
		ChevronDownIcon,
		ChevronUpIcon,
		ReimburseIcon,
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
			// balances are computed from the projects Cospend already loaded, so there is nothing to wait for
			loading: false,
			error: null,
			options: getOptions(),
			expandedPersons: [],
			collapsedPersons: [],
		}
	},

	computed: {
		balanceData() {
			if (!this.pluginContext) {
				return null
			}
			return computeCrossProjectBalances(this.pluginContext, getCurrentUser()?.uid ?? '', t(APP_ID, 'No currency'))
		},
		personSortBy() {
			return this.options.personSortBy
		},
		personSortOrder() {
			return this.options.personSortOrder
		},
		summarySortBy() {
			return this.options.summarySortBy
		},
		summarySortOrder() {
			return this.options.summarySortOrder
		},
		showSummaryFirst() {
			return this.options.showSummaryFirst
		},
		// when on, each person shows a "Show X projects" toggle; when off, project rows start expanded
		hideProjectsByDefault() {
			return this.options.hideProjectsByDefault
		},

		// only people with something to settle (> 0.01 in some currency)
		sortedPersonBalances() {
			if (!this.balanceData?.personBalances) {
				return []
			}
			const sortedPersons = this.balanceData.personBalances.filter(person => this.hasSettleableBalances(person))
			sortedPersons.sort((a, b) => {
				let compareValue
				switch (this.personSortBy) {
					case 'name':
						compareValue = a.member.name.localeCompare(b.member.name)
						break
					case 'currency': {
						const currenciesA = Object.keys(a.currencyBalances).sort().join(',')
						const currenciesB = Object.keys(b.currencyBalances).sort().join(',')
						compareValue = currenciesA.localeCompare(currenciesB)
						break
					}
					case 'balance':
					default: {
						// in cents, so float noise cannot hide a tie from the name tie-break below
						const maxBalanceA = Math.max(...Object.values(a.currencyBalances).map(cb => Math.round(Math.abs(cb.totalBalance) * 100)))
						const maxBalanceB = Math.max(...Object.values(b.currencyBalances).map(cb => Math.round(Math.abs(cb.totalBalance) * 100)))
						compareValue = maxBalanceA - maxBalanceB
						break
					}
				}
				return (this.personSortOrder === 'asc' ? compareValue : -compareValue)
					|| a.member.name.localeCompare(b.member.name)
			})
			return sortedPersons
		},

		sortedCurrencyTotals() {
			if (!this.balanceData?.currencyTotals) {
				return []
			}
			const sortedTotals = [...this.balanceData.currencyTotals]
			sortedTotals.sort((a, b) => {
				let compareValue
				switch (this.summarySortBy) {
					case 'currency':
						compareValue = a.currency.localeCompare(b.currency)
						break
					case 'amount':
					default:
						compareValue = Math.abs(a.netBalance) - Math.abs(b.netBalance)
						break
				}
				return this.summarySortOrder === 'asc' ? compareValue : -compareValue
			})
			return sortedTotals
		},
	},

	watch: {
		// a changed default applies to every person again
		hideProjectsByDefault() {
			this.expandedPersons = []
			this.collapsedPersons = []
		},
	},

	methods: {
		// "Retry": reload every project's balances from the server
		loadBalances() {
			for (const projectId of Object.keys(this.pluginContext?.projects ?? {})) {
				emit('cospend:refresh-project', { projectId })
			}
		},

		formatCurrency(amount) {
			return new Intl.NumberFormat(navigator.language, {
				minimumFractionDigits: 2,
				maximumFractionDigits: 2,
			}).format(amount)
		},

		getPersonKey(person) {
			return person?.personKey ?? getPersonKey(person?.member)
		},

		togglePersonExpansion(personKey) {
			const list = this.hideProjectsByDefault ? this.expandedPersons : this.collapsedPersons
			const index = list.indexOf(personKey)
			if (index === -1) {
				list.push(personKey)
			} else {
				list.splice(index, 1)
			}
		},

		isPersonExpanded(personKey) {
			return this.hideProjectsByDefault
				? this.expandedPersons.includes(personKey)
				: !this.collapsedPersons.includes(personKey)
		},

		startSettlement(person) {
			store.selectedPerson = JSON.parse(JSON.stringify(person))
			// on a phone the list and the main view are separate screens
			emit('cospend:show-plugin-details', { pluginId: PLUGIN_ID })
		},

		hasSettleableBalances(person) {
			if (!person?.currencyBalances) {
				return false
			}
			return Object.values(person.currencyBalances)
				.some(currencyBalance => Math.abs(currencyBalance.totalBalance) > 0.01)
		},
	},
}
</script>

<style lang="scss" scoped>
// Global rule: All currency amounts use tabular numbers for consistent digit alignment
.amount,
.amount-value,
.amount-input,
.currency-label,
.amount-display,
.summary-card .amount,
.summary-card-compact .amount,
.currency-summary .amount {
	font-family: var(--font-face) !important;
	font-variant-numeric: tabular-nums !important;
	font-weight: 600;
}

.cross-project-balances {
	--cp-positive-text: var(--color-text-success, var(--color-success));
	--cp-negative-text: var(--color-text-error, var(--color-error));
	--cp-warning-bg: rgba(var(--color-warning-rgb, 252, 176, 64), 0.14);
	--cp-warning-border: var(--color-warning, var(--color-primary-element));
	--cp-warning-text: var(--color-main-text);
	padding: 16px;
	max-width: 1200px;
	margin: 0 auto;

	@media (max-width: 768px) {
		padding: 8px;
		max-width: none;
		margin: 0;
	}
}

// Main two-column layout
.main-layout {
	display: flex;
	gap: 24px;
	min-height: 600px;

	@media (max-width: 1024px) {
		flex-direction: column;
		gap: 16px;
		min-height: auto;
	}

	@media (max-width: 768px) {
		gap: 12px;
		min-height: auto;
	}
}

.settlement-area {
	flex: 0 0 400px;

	@media (max-width: 1024px) {
		flex: none;
	}
}

.balances-area {
	flex: 1;
	min-width: 0; // Prevents flex item from overflowing
	overflow-y: auto; // Add vertical scrolling
	max-height: calc(100vh - 150px); // Limit height to viewport minus header
}

// Settlement placeholder when no settlement is active
.settlement-placeholder {
	height: 100%;
	display: flex;
	align-items: center;
	justify-content: center;
	background-color: var(--color-background-hover);
	border: 2px dashed var(--color-border);
	border-radius: var(--border-radius-large);
	min-height: 300px;

	.placeholder-content {
		text-align: center;
		color: var(--color-text-maxcontrast);

		h3 {
			margin: 16px 0 8px 0;
			font-size: 1.1em;
		}

		p {
			margin: 0;
			font-size: 0.9em;
		}
	}
}

.header {
	margin-bottom: 24px;

	@media (max-width: 768px) {
		margin-bottom: 16px;
	}

	.header-content {
		display: flex;
		justify-content: space-between;
		align-items: flex-start;
		gap: 16px;

		@media (max-width: 768px) {
			flex-direction: column;
			gap: 12px;
			align-items: center;
		}
	}

	.title-section {
		flex: 1;
		text-align: center;
	}

	h2 {
		margin-top: 0px;
		margin-bottom: 8px;
		font-size: 1.4em;

		@media (max-width: 768px) {
			font-size: 1.2em;
		}
	}

	.subtitle {
		color: var(--color-text-maxcontrast);
		margin: 0;
		font-size: 0.9em;

		@media (max-width: 768px) {
			font-size: 0.8em;
		}
	}
}

.loading-container {
	text-align: center;
	padding: 40px 16px;

	p {
		margin-top: 16px;
		color: var(--color-text-maxcontrast);
	}
}

.error-container {
	padding: 32px 16px;
}

.summary-section {
	margin-top: 24px;
	margin-bottom: 32px;

	h3 {
		margin-bottom: 16px;
		font-size: 1.2em;
	}
}

.currency-summaries {
	display: grid;
	grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
	gap: 16px;
}

.currency-summary {
	border: 1px solid var(--color-border);
	border-radius: 8px;
	padding: 12px;
	background: var(--color-background-hover);

	.currency-header {
		margin: 0 0 8px 0;
		font-size: 0.9em;
		font-weight: bold;
		text-align: center;
		color: var(--color-text-light);
		padding: 6px 12px;
		background: var(--color-background-dark);
		border: 1px solid var(--color-border-dark);
		border-radius: 4px;
		display: block;
		width: 100%;
		box-sizing: border-box;
		box-shadow: 0 1px 3px rgba(0, 0, 0, 0.1);
	}
}

.summary-cards {
	display: flex;
	flex-wrap: wrap;
	gap: 16px;
	margin-bottom: 0;

	@media (max-width: 768px) {
		flex-direction: column;
		gap: 12px;
	}
}

.summary-card {
	background: var(--color-background-hover);
	border-radius: 8px;
	padding: 16px;
	border: 1px solid var(--color-border);
	display: flex;
	align-items: center;
	gap: 12px;
	transition: all 0.2s ease;
	white-space: nowrap;
	flex-shrink: 0;

	@media (max-width: 768px) {
		padding: 12px;
		gap: 10px;
		white-space: normal;
	}

	&:hover {
		border-color: var(--color-primary);
		transform: translateY(-1px);
		box-shadow: 0 2px 8px rgba(0, 0, 0, 0.1);
	}

	.card-icon {
		width: 36px;
		height: 36px;
		border-radius: 50%;
		display: flex;
		align-items: center;
		justify-content: center;
		flex-shrink: 0;

		&.positive {
			background: rgba(var(--color-success-rgb), 0.1);
			color: var(--cp-positive-text);
		}

		&.negative {
			background: rgba(var(--color-error-rgb), 0.1);
			color: var(--cp-negative-text);
		}
	}

	.card-content {
		flex: 1;

		h4, h5 {
			margin: 0 0 4px 0;
			font-size: 0.85em;
			color: var(--color-text-maxcontrast);
			font-weight: 500;
		}

		.amount {
			font-family: var(--font-face);
			font-size: 1.2em;
			font-weight: bold;
			font-variant-numeric: tabular-nums;

			&.positive {
				color: var(--cp-positive-text);
			}

			&.negative {
				color: var(--cp-negative-text);
			}
		}
	}
}

/* Compact summary cards styles */
.summary-cards-compact {
	display: grid;
	grid-template-columns: repeat(auto-fit, minmax(80px, 1fr));
	gap: 6px;
}

.summary-card-compact {
	display: flex;
	align-items: center;
	gap: 4px;
	padding: 4px 6px;
	border-radius: 4px;
	background: var(--color-background-hover);
	border: 1px solid var(--color-border);
	min-width: 0;
	transition: all 0.2s ease;

	&:hover {
		border-color: var(--color-primary);
		box-shadow: 0 1px 4px rgba(0, 0, 0, 0.08);
	}

	.card-icon-compact {
		width: 16px;
		height: 16px;
		border-radius: 50%;
		display: flex;
		align-items: center;
		justify-content: center;
		flex-shrink: 0;

		&.positive {
			background: rgba(var(--color-success-rgb), 0.1);
			color: var(--cp-positive-text);
		}

		&.negative {
			background: rgba(var(--color-error-rgb), 0.1);
			color: var(--cp-negative-text);
		}
	}

	.card-content-compact {
		display: flex;
		flex-direction: column;
		gap: 2px;
		min-width: 0;
		flex: 1;
		align-items: flex-end;

		.label {
			font-size: 12px;
			color: var(--color-text-maxcontrast);
			font-weight: 500;
			line-height: 1.1;
		}

		.amount {
			font-size: 14px;
			font-weight: 600;
			line-height: 1.1;
			font-family: 'SF Mono', 'Monaco', 'Inconsolata', 'Fira Code', 'Fira Mono', 'Roboto Mono', 'Consolas', monospace;
			font-variant-numeric: tabular-nums;

			&.positive {
				color: var(--cp-positive-text);
			}

			&.negative {
				color: var(--cp-negative-text);
			}
		}
	}
}

// Section header styles with sorting controls
.section-header {
	display: flex;
	justify-content: space-between;
	align-items: center;
	margin-bottom: 12px; /* Reduced from 16px to match summary spacing better */

	h3 {
		margin: 0;
		font-size: 1.2em;
	}

	.sort-controls {
		display: flex;
		align-items: center;
		gap: 8px;

		label {
			font-size: 0.9em;
			color: var(--color-text-maxcontrast);
			margin: 0;
		}

		.sort-dropdown {
			padding: 6px 8px;
			border: 1px solid var(--color-border);
			border-radius: var(--border-radius);
			background: var(--color-main-background);
			color: var(--color-main-text);
			font-size: 0.85em;
			min-width: 100px;

			&.order-dropdown {
				min-width: 120px;
			}

			&:focus {
				outline: none;
				border-color: var(--color-primary-element);
			}
		}
	}
}

.person-section {
	h3 {
		margin-bottom: 16px;
		font-size: 1.2em;
	}
}

.person-list {
	display: grid;
	grid-template-columns: repeat(auto-fit, minmax(max(260px, 25%), 1fr));
	gap: 16px;

	@media (max-width: 768px) {
		grid-template-columns: 1fr;
	}
}

.person-card {
	background: var(--color-background-hover);
	border-radius: 8px;
	padding: 16px;
	border: 1px solid var(--color-border);
	transition: all 0.2s ease;
	width: 100%;
	box-sizing: border-box;
	align-self: start; /* Prevent cards from stretching when others expand */

	@media (max-width: 768px) {
		padding: 12px;
		border-radius: 6px;
	}

	&:hover {
		border-color: var(--color-primary);
		box-shadow: 0 1px 4px rgba(0, 0, 0, 0.1);
	}
}

.person-header {
	display: flex;
	align-items: flex-start; /* Changed from center to flex-start to align with name */
	gap: 10px;
	margin-bottom: 12px;
}

.person-avatar {
	flex-shrink: 0;
}

.anonymous-avatar {
	width: 28px;
	height: 28px;
	border-radius: 50%;
	background: var(--color-primary);
	color: var(--color-primary-element-text, #fff);
	display: flex;
	align-items: center;
	justify-content: center;
	font-weight: bold;
	font-size: 12px;
}

.person-info {
	flex: 1;
	min-width: 0;
}

.person-name {
	margin: 0 0 6px 0;
	font-size: 1em;
	font-weight: 600;
	white-space: nowrap;
	overflow: hidden;
	text-overflow: ellipsis;
}

.currency-balances {
	display: flex;
	flex-direction: column;
	gap: 2px;
}

.header-actions {
	display: flex;
	align-items: center;
	gap: 8px;
	flex-shrink: 0;

	.button-vue {
		flex-shrink: 0;
	}
}

.currency-balance {
	font-weight: 500;
	font-size: 0.85em;
	display: flex;
	align-items: center;
	// wrap rather than run under the Settle button in a narrow list pane
	overflow-wrap: anywhere;

	&.positive {
		color: var(--cp-positive-text);
	}

	&.negative {
		color: var(--cp-negative-text);
	}
}

.project-breakdown {
	margin-top: 10px;

	> .button-vue {
		width: 100%;
		justify-content: space-between;
		padding: 8px 12px;
		font-size: 0.85em;
	}
}

.project-list {
	margin-top: 10px;
	border-top: 1px solid var(--color-border);
	padding-top: 10px;
}

.project-item {
	display: flex;
	justify-content: space-between;
	align-items: center;
	padding: 6px 0;
	border-bottom: 1px solid var(--color-border-dark);
	gap: 8px;
	font-size: 0.85em;

	&:last-child {
		border-bottom: none;
	}
}

.project-name {
	color: var(--color-text-maxcontrast);
	flex: 1;
	white-space: nowrap;
	overflow: hidden;
	text-overflow: ellipsis;
}

.project-currency {
	color: var(--color-text-maxcontrast);
	font-size: 0.75em;
	font-weight: bold;
	background: var(--color-background-dark);
	padding: 2px 4px;
	border-radius: 3px;
	flex-shrink: 0;
}

.project-balance {
	font-weight: 600;
	flex-shrink: 0;

	&.positive {
		color: var(--cp-positive-text);
	}

	&.negative {
		color: var(--cp-negative-text);
	}
}

.single-project {
	margin-top: 6px;
	padding-top: 6px;
	border-top: 1px solid var(--color-border);
	display: flex;
	align-items: center;
	gap: 6px;
	font-size: 0.8em;

	.project-name {
		color: var(--color-text-maxcontrast);
	}

	.project-currency {
		color: var(--color-text-maxcontrast);
		opacity: 0.8;
		font-size: 0.75em;
	}
}

.no-balances {
	padding: 40px 16px;
}

// Settlement window styles (left panel)
.settlement-window {
	background-color: var(--color-main-background);
	border: 1px solid var(--color-border);
	border-radius: var(--border-radius-large);
	padding: 20px;
	height: fit-content;

	.settlement-header {
		margin-bottom: 20px;
		display: flex;
		justify-content: space-between;
		align-items: flex-start;
		gap: 12px;

		h3 {
			margin: 0 0 4px 0;
			color: var(--color-main-text);
			font-size: 1.2em;
		}

		h4 {
			margin: 0;
			color: var(--color-text-maxcontrast);
			font-size: 1em;
			font-weight: normal;
		}
	}

	.currency-selection {
		margin-bottom: 20px;
		display: flex;
		align-items: center;
		gap: 12px;

		label {
			font-weight: 500;
			color: var(--color-main-text);
			min-width: 80px;
		}

		.currency-dropdown {
			flex: 1;
			padding: 8px 12px;
			border: 1px solid var(--color-border);
			border-radius: var(--border-radius);
			background-color: var(--color-main-background);
			color: var(--color-main-text);
			font-size: 14px;

			&:focus {
				outline: none;
				border-color: var(--color-primary-element);
			}
		}
	}

	.settlement-controls {
		margin-bottom: 20px;

		.amount-section {
			margin-bottom: 12px;

			label {
				display: block;
				font-weight: 500;
				color: var(--color-main-text);
				margin-bottom: 8px;
			}

			.amount-display {
				.partial-amount {
					display: flex;
					align-items: center;
					gap: 8px;

					.amount-input {
						width: 120px;
						padding: 8px 12px;
						border: 1px solid var(--color-border);
						border-radius: var(--border-radius);
						background-color: var(--color-main-background);
						color: var(--color-main-text);
						font-size: 14px;
						text-align: center;

						&:focus {
							outline: none;
							border-color: var(--color-primary-element);
						}
					}

					.currency-label {
						color: var(--color-text-maxcontrast);
						font-weight: 500;
						font-size: 14px;
					}
				}

				.full-amount {
					display: flex;
					align-items: center;
					gap: 8px;

					.amount-value {
						font-weight: 600;
						font-size: 16px;
						color: var(--color-primary);
					}

					.currency-label {
						color: var(--color-text-maxcontrast);
						font-weight: 500;
						font-size: 14px;
					}
				}
			}
		}

		.settlement-type-buttons {
			display: flex;
			justify-content: flex-end;
		}
	}

	.partial-hint {
		font-size: 0.85em;
		color: var(--color-text-maxcontrast);
		margin-bottom: 16px;
		font-style: italic;
	}

	// Project breakdown preview
	.project-breakdown-preview {
		background-color: var(--color-background-hover);
		padding: 16px;
		border-radius: var(--border-radius-large);
		margin-bottom: 20px;

		h5 {
			margin: 0 0 12px 0;
			font-size: 0.9em;
			color: var(--color-text-maxcontrast);
		}

		.project-list {
			.project-preview {
				margin-bottom: 12px;
				border-bottom: 1px solid var(--color-border);

				&:last-child {
					border-bottom: none;
					margin-bottom: 0;
				}

				.project-row {
					display: flex;
					align-items: center;
					justify-content: space-between;
					gap: 12px;
					padding: 8px 0;

					.project-name {
						color: var(--color-main-text);
						font-weight: 500;
						flex: 1;
						min-width: 0;
						overflow: hidden;
						text-overflow: ellipsis;
					}

					.bill-amount {
						color: var(--color-primary);
						font-weight: 600;
						white-space: nowrap;
					}

					.project-amount-input {
						width: 80px;
						padding: 4px 8px;
						border: 1px solid var(--color-border);
						border-radius: var(--border-radius);
						background-color: var(--color-main-background);
						color: var(--color-main-text);
						font-size: 12px;
						text-align: center;

						&:focus {
							outline: none;
							border-color: var(--color-primary-element);
						}
					}
				}

				.project-overpayment {
					margin: 4px 0 0 0;
					padding: 6px 8px;
					font-size: 0.75em;
				}
			}
		}

		.validation-error {
			margin-top: 12px;
			padding: 12px;
			background-color: rgba(var(--color-error-rgb), 0.1);
			border: 1px solid var(--color-error);
			border-radius: var(--border-radius);
			color: var(--cp-negative-text);
			font-size: 0.85em;
			font-weight: 500;
		}

		.validation-warning {
			margin-top: 12px;
			padding: 12px;
			background-color: rgba(var(--color-warning-rgb), 0.1);
			border: 1px solid var(--color-warning);
			border-radius: var(--border-radius);
			color: var(--color-warning);
			font-size: 0.85em;
			font-weight: 500;

			&.overpayment-notice {
				background-color: var(--cp-warning-bg);
				border-color: var(--cp-warning-border);
				color: var(--cp-warning-text);

				strong {
					font-weight: 600;
				}
			}
		}
	}

	.settlement-actions {
		display: flex;
		justify-content: flex-end;
		gap: 12px;
		padding-top: 16px;
		border-top: 1px solid var(--color-border);
	}
}

.person-actions {
	display: flex;
	align-items: flex-start; /* Align with the top of person-info (name level) */
	gap: 8px;
	padding-top: 2px; /* Small offset to align better with name text */

	.button-vue {
		flex-shrink: 0;
		padding: 4px 12px !important;
		font-size: 0.9em;
	}

	:deep(.button-vue__wrapper) {
		gap: 4px !important;
	}

	:deep(.button-vue__icon) {
		width: 16px !important;
		height: 16px !important;
		min-width: 16px !important;
	}
}

	.settlement-controls {
		display: flex;
		justify-content: space-between;
		align-items: flex-start;
		gap: 16px;
		margin-bottom: 12px;

		.amount-section {
			flex: 1;

			label {
				display: block;
				font-weight: 500;
				color: var(--color-main-text);
				margin-bottom: 6px;
				font-size: 0.9em;
			}

			.amount-display {
				.full-amount, .partial-amount {
					display: flex;
					align-items: center;
					gap: 8px;

					.amount-value {
						font-weight: 600;
						font-size: 16px;
						color: var(--color-primary);
					}

					.amount-input {
						width: 100px;
						padding: 6px 8px;
						border: 1px solid var(--color-border);
						border-radius: var(--border-radius);
						background-color: var(--color-main-background);
						color: var(--color-main-text);
						font-size: 14px;
						text-align: center;

						&:focus {
							outline: none;
							border-color: var(--color-primary-element);
						}
					}

					.currency-label {
						color: var(--color-text-maxcontrast);
						font-weight: 500;
						font-size: 14px;
					}
				}
			}
		}

		.settlement-type-buttons {
			flex-shrink: 0;
		}
	}

	.partial-hint {
		font-size: 0.8em;
		color: var(--color-text-maxcontrast);
		margin-bottom: 12px;
		font-style: italic;
	}

	.project-breakdown-preview {
		background-color: var(--color-main-background);
		border: 1px solid var(--color-border);
		border-radius: var(--border-radius);
		padding: 12px;
		margin-bottom: 12px;

		h5 {
			margin: 0 0 8px 0;
			font-size: 0.9em;
			color: var(--color-text-maxcontrast);
		}

		.project-list {
			.project-preview {
				margin-bottom: 8px;

				&:last-child {
					margin-bottom: 0;
				}

				.project-row {
					display: flex;
					align-items: center;
					justify-content: space-between;
					gap: 8px;
					padding: 6px 0;

					.project-name {
						color: var(--color-main-text);
						font-weight: 500;
						flex: 1;
						min-width: 0;
						overflow: hidden;
						text-overflow: ellipsis;
					}

					.bill-amount {
						color: var(--color-primary);
						font-weight: 600;
						white-space: nowrap;
					}

					.project-amount-input {
						width: 80px;
						padding: 4px 6px;
						border: 1px solid var(--color-border);
						border-radius: var(--border-radius);
						background-color: var(--color-main-background);
						color: var(--color-main-text);
						font-size: 12px;
						text-align: center;

						&:focus {
							outline: none;
							border-color: var(--color-primary-element);
						}
					}
				}

				.overpayment-notice {
					margin: 4px 0 0 0;
					padding: 6px 8px;
					font-size: 0.75em;
					background-color: var(--cp-warning-bg);
					border-color: var(--cp-warning-border);
					color: var(--cp-warning-text);

					strong {
						font-weight: 600;
					}
				}
			}
		}

		.validation-error {
			margin-top: 12px;
			padding: 12px;
			background-color: rgba(var(--color-error-rgb), 0.1);
			border: 1px solid var(--color-error);
			border-radius: var(--border-radius);
			color: var(--cp-negative-text);
			font-size: 0.85em;
			font-weight: 500;
		}

		.validation-warning {
			margin-top: 12px;
			padding: 12px;
			background-color: rgba(var(--color-warning-rgb), 0.1);
			border: 1px solid var(--color-warning);
			border-radius: var(--border-radius);
			color: var(--color-warning);
			font-size: 0.85em;
			font-weight: 500;

			&.overpayment-notice {
				background-color: var(--cp-warning-bg);
				border-color: var(--cp-warning-border);
				color: var(--cp-warning-text);

				strong {
					font-weight: 600;
				}
			}
		}
	}

	.settlement-actions {
		display: flex;
		justify-content: flex-end;
		gap: 12px;
		padding-top: 16px;
		border-top: 1px solid var(--color-border);
	}
</style>
