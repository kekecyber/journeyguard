/* eslint-disable import/first */
/**
 * Foreground-service worker must register before React mounts (Notifee requirement).
 * Background task definition also loads early.
 */
import './src/bootstrapForeground';
import './src/tasks/registerBackgroundTasks';

import { registerRootComponent } from 'expo';
import App from './App';

registerRootComponent(App);
