<?php

/**
 * SPDX-FileCopyrightText: 2026 Nextcloud GmbH and Nextcloud contributors
 * SPDX-License-Identifier: AGPL-3.0-or-later
 */

declare(strict_types=1);

namespace OCA\CospendCrossProject\Listener;

use OCA\CospendCrossProject\AppInfo\Application;
use OCP\AppFramework\Http\Events\BeforeTemplateRenderedEvent;
use OCP\EventDispatcher\Event;
use OCP\EventDispatcher\IEventListener;
use OCP\Util;

/** @template-implements IEventListener<BeforeTemplateRenderedEvent> */
class CospendPluginInjector implements IEventListener {
	public function handle(Event $event): void {
		if (!$event instanceof BeforeTemplateRenderedEvent) {
			return;
		}
		// cross-project balances need a logged-in user: public share pages only see one project
		if ($event->getResponse()->getApp() !== 'cospend' || !$event->isLoggedIn()) {
			return;
		}
		Util::addScript(Application::APP_ID, Application::APP_ID . '-plugin');
	}
}
