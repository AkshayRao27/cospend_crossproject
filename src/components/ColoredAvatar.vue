<!--
  - SPDX-FileCopyrightText: 2019 Nextcloud GmbH and Nextcloud contributors
  - SPDX-License-Identifier: AGPL-3.0-or-later
-->
<template>
	<NcAvatar v-if="showMe"
		class="colored-avatar"
		:is-no-user="isNoUser"
		:disable-menu="disableMenu"
		:disable-tooltip="disableTooltip"
		:hide-status="hideStatus"
		:display-name="displayName"
		:style="cssVars"
		v-bind="$attrs">
		<template v-if="displayName && isNoUser" #icon>
			<div class="initials-avatar">
				{{ initials }}
			</div>
		</template>
	</NcAvatar>
	<div v-else />
</template>

<script>
import NcAvatar from '@nextcloud/vue/components/NcAvatar'

function hexToRgb(hex) {
	const result = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(hex)
	return result
		? { r: parseInt(result[1], 16), g: parseInt(result[2], 16), b: parseInt(result[3], 16) }
		: null
}

function getColorBrightness(rgb) {
	return 0.2126 * rgb.r + 0.7152 * rgb.g + 0.0722 * rgb.b
}

export default {
	name: 'ColoredAvatar',

	components: {
		NcAvatar,
	},

	props: {
		color: {
			type: String,
			default: '',
		},
		isNoUser: {
			type: Boolean,
			default: false,
		},
		disableMenu: {
			type: Boolean,
			default: true,
		},
		disableTooltip: {
			type: Boolean,
			default: true,
		},
		hideStatus: {
			type: Boolean,
			default: false,
		},
		displayName: {
			type: String,
			default: undefined,
		},
	},

	data() {
		return {
			showMe: true,
		}
	},

	computed: {
		cssVars() {
			return {
				'--member-bg-color': '#' + this.color,
				'--member-text-color': this.textColor,
			}
		},
		textColor() {
			if (this.color && this.isNoUser) {
				const rgb = hexToRgb(this.color)
				const colorBrightness = getColorBrightness(rgb)
				return colorBrightness > 80
					? 'black'
					: 'white'
			}
			return 'gray'
		},
		initials() {
			if (this.displayName) {
				const parts = this.displayName.split(/\s+/)
				const initials = parts.length > 1
					? parts[0][0] + parts[1][0]
					: parts.length > 0
						? parts[0][0]
						: '?'
				return initials.toUpperCase()
			}
			return '?'
		},
	},

	watch: {
		isNoUser(val) {
			// trick to re-render the avatar in case isNoUser changes
			// re-render only if we show the user status (which is what's not rendered correctly)
			if (!this.hideStatus) {
				this.showMe = false
				this.$nextTick(() => {
					this.showMe = true
				})
			}
		},
	},

	methods: {
	},
}
</script>

<style scoped lang="scss">
.initials-avatar {
	display: flex;
	align-items: center;
	justify-content: center;
	border-radius: 50%;
	background-color: var(--member-bg-color) !important;
	color: var(--member-text-color) !important;
	position: absolute;
	left: 0;
	width: 100%;
	height: 100%;
}

:deep(.avatardiv__user-status) {
  --avatar-status-size-min: 10px !important;
}
</style>
