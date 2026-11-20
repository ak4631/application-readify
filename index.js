/**
 * @format
 */

import { AppRegistry } from 'react-native';
import App from './App';
import { registerBackgroundPushHandler } from './lib/push';
import { name as appName } from './app.json';

registerBackgroundPushHandler();

AppRegistry.registerComponent(appName, () => App);
