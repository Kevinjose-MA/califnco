// Push notifications via Firebase Cloud Messaging (FCM).
//
// We use the *native device token* (getDevicePushTokenAsync), which on Android
// is the FCM registration token. The API sends to it with firebase-admin, so
// no Expo push service is involved.
//
// Expo Go can't receive remote push on Android (SDK 53+), so everything here
// is skipped there. expo-notifications is required lazily so Expo Go never
// even loads the push code path. It works in the EAS development/preview builds.
import Constants, { ExecutionEnvironment } from 'expo-constants';
import * as Device from 'expo-device';
import { router } from 'expo-router';
import { arrayRemove, arrayUnion, doc, updateDoc } from 'firebase/firestore';
import { Platform } from 'react-native';

import { db } from '@/lib/firebase';

export const isExpoGo = Constants.executionEnvironment === ExecutionEnvironment.StoreClient;
export const pushSupported = !isExpoGo && Device.isDevice && Platform.OS !== 'web';

let Notifications = null;
function lib() {
  if (!pushSupported) return null;
  // eslint-disable-next-line global-require
  if (!Notifications) Notifications = require('expo-notifications');
  return Notifications;
}

let currentToken = null;

/** Show notifications even when the app is open, and create the Android channel. */
export async function setupNotifications() {
  const N = lib();
  if (!N) return;
  N.setNotificationHandler({
    handleNotification: async () => ({ shouldShowBanner: true, shouldShowList: true, shouldPlaySound: true, shouldSetBadge: false }),
  });
  if (Platform.OS === 'android') {
    // Must match the channelId the API sends ('orders').
    await N.setNotificationChannelAsync('orders', {
      name: 'Order updates',
      importance: N.AndroidImportance.HIGH,
      vibrationPattern: [0, 200, 120, 200],
      lightColor: '#0B74D1',
    });
  }
}

/**
 * Ask permission, get the FCM token and save it to users/{uid}.fcmTokens.
 * Returns a short status string (useful for the profile screen / debugging).
 */
export async function registerForPush(uid) {
  const N = lib();
  if (!N) return isExpoGo ? 'Push needs the development build (not available in Expo Go)' : 'Push not supported on this device';
  try {
    let { status } = await N.getPermissionsAsync();
    if (status !== 'granted') ({ status } = await N.requestPermissionsAsync());
    if (status !== 'granted') return 'Notifications are turned off for AquaPure';

    const { data: token } = await N.getDevicePushTokenAsync();
    if (!token) return 'Could not get a device token';
    currentToken = token;
    // arrayUnion: no duplicates if the same phone registers again.
    await updateDoc(doc(db, 'users', uid), { fcmTokens: arrayUnion(token) });
    return 'Push notifications on';
  } catch (e) {
    console.warn('[push] register failed:', e?.message);
    return `Push setup failed: ${e?.message || 'unknown error'}`;
  }
}

/** On logout: stop sending this user's notifications to this phone. */
export async function unregisterPush(uid) {
  if (!currentToken || !uid) return;
  await updateDoc(doc(db, 'users', uid), { fcmTokens: arrayRemove(currentToken) }).catch(() => {});
  currentToken = null;
}

/** Tapping a notification opens the related order. Returns an unsubscribe function. */
export function listenForTaps() {
  const N = lib();
  if (!N) return () => {};
  const open = (response) => {
    const data = response?.notification?.request?.content?.data || {};
    if (data.orderId) router.push(`/order/${data.orderId}`);
  };
  // App was closed and opened by tapping a notification.
  N.getLastNotificationResponseAsync().then((r) => r && open(r)).catch(() => {});
  // App was open / in background.
  const sub = N.addNotificationResponseReceivedListener(open);
  return () => sub.remove();
}
