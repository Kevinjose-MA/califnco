// Root layout: providers + role-aware navigation.
//
// Stack.Protected only exposes the screens a user is allowed to see. When the
// guard values change (login, logout, dealer approved), Expo Router redirects
// automatically, so screens never need manual "if not logged in, go to login" code.
import { DarkTheme, DefaultTheme, Stack, ThemeProvider as NavThemeProvider } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import { AuthProvider, useAuth } from '@/context/AuthContext';
import { CartProvider } from '@/context/CartContext';
import { ProductsProvider } from '@/context/ProductsContext';
import { ThemeProvider, useTheme } from '@/context/ThemeContext';
import { listenForTaps, registerForPush, setupNotifications } from '@/lib/push';

SplashScreen.preventAutoHideAsync().catch(() => {});

function RootNavigator() {
  const { status, profile, user } = useAuth();
  const { colors, isDark } = useTheme();

  useEffect(() => {
    if (status !== 'loading') SplashScreen.hideAsync().catch(() => {});
  }, [status]);

  const ready = status === 'ready';
  const dealerBlocked = ready && profile?.role === 'dealer' && profile?.dealerStatus !== 'approved';
  const canShop = ready && !dealerBlocked;

  // Push (FCM): register this phone once the user can shop; open orders on tap.
  // No-ops in Expo Go, where remote push isn't available.
  const uid = user?.uid;
  useEffect(() => {
    if (!canShop || !uid) return undefined;
    let stopTaps = () => {};
    setupNotifications()
      .then(() => registerForPush(uid))
      .then((msg) => console.log('[push]', msg))
      .finally(() => {
        stopTaps = listenForTaps();
      });
    return () => stopTaps();
  }, [canShop, uid]);

  const base = isDark ? DarkTheme : DefaultTheme;
  const navTheme = {
    ...base,
    colors: { ...base.colors, primary: colors.primary, background: colors.background, card: colors.card, text: colors.text, border: colors.border },
  };

  return (
    <NavThemeProvider value={navTheme}>
      <StatusBar style={isDark ? 'light' : 'dark'} />
      <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.background } }}>
        <Stack.Protected guard={status === 'loading'}>
          <Stack.Screen name="loading" />
        </Stack.Protected>

        <Stack.Protected guard={status === 'signedOut'}>
          <Stack.Screen name="(auth)" />
        </Stack.Protected>

        <Stack.Protected guard={status === 'noProfile'}>
          <Stack.Screen name="no-profile" />
        </Stack.Protected>

        <Stack.Protected guard={dealerBlocked}>
          <Stack.Screen name="pending" />
        </Stack.Protected>

        <Stack.Protected guard={canShop}>
          <Stack.Screen name="(tabs)" />
          <Stack.Screen
            name="product/[id]"
            options={{ headerShown: true, title: '', headerShadowVisible: false, headerStyle: { backgroundColor: colors.background } }}
          />
          <Stack.Screen
            name="checkout"
            options={{ headerShown: true, title: 'Checkout', headerShadowVisible: false, headerStyle: { backgroundColor: colors.background } }}
          />
          <Stack.Screen name="order-success" options={{ animation: 'fade', gestureEnabled: false }} />
          <Stack.Screen
            name="order/[id]"
            options={{ headerShown: true, title: 'Order', headerShadowVisible: false, headerStyle: { backgroundColor: colors.background } }}
          />
          {['address', 'edit-profile', 'service/index', 'service/new'].map((name) => (
            <Stack.Screen
              key={name}
              name={name}
              options={{ headerShown: true, headerShadowVisible: false, headerStyle: { backgroundColor: colors.background } }}
            />
          ))}
        </Stack.Protected>
      </Stack>
    </NavThemeProvider>
  );
}

export default function RootLayout() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <ThemeProvider>
        <AuthProvider>
          <ProductsProvider>
            <CartProvider>
              <RootNavigator />
            </CartProvider>
          </ProductsProvider>
        </AuthProvider>
      </ThemeProvider>
    </GestureHandlerRootView>
  );
}
