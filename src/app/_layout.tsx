import {
  Poppins_400Regular,
  Poppins_500Medium,
  Poppins_600SemiBold,
  Poppins_700Bold,
  useFonts,
} from '@expo-google-fonts/poppins';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useSyncExternalStore } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import { useReducedMotion } from '../hooks/useReducedMotion';
import { useCashStore } from '../store/cashStore';
import { useMenuStore } from '../store/menuStore';
import { useOrderStore } from '../store/orderStore';
import { useSettingsStore } from '../store/settingsStore';
import { colors } from '../theme';

const SAVED = [useOrderStore.persist, useSettingsStore.persist, useMenuStore.persist, useCashStore.persist];
const subscribeHydration = (cb: () => void) => {
  const stops = SAVED.map((p) => p.onFinishHydration(cb));
  return () => stops.forEach((stop) => stop());
};
const getHydrated = () => SAVED.every((p) => p.hasHydrated());

/** True once orders, settings, menu changes and the cash book have been read back from storage. */
function useStoreHydrated() {
  return useSyncExternalStore(subscribeHydration, getHydrated, getHydrated);
}

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    Poppins_400Regular,
    Poppins_500Medium,
    Poppins_600SemiBold,
    Poppins_700Bold,
  });
  const hydrated = useStoreHydrated();
  const reduceMotion = useReducedMotion();
  const ready = (fontsLoaded || fontError != null) && hydrated;

  return (
    <GestureHandlerRootView style={styles.root}>
      <SafeAreaProvider>
        <StatusBar style="dark" />
        {ready ? (
          <Stack
            screenOptions={{
              headerShown: false,
              contentStyle: { backgroundColor: colors.bg },
              // Drill-in screens (Menu, tables, orders) slide: the
              // direction tells you where you are. Reduced motion: fade instead.
              animation: reduceMotion ? 'fade' : 'slide_from_right',
            }}
          >
            <Stack.Screen name="index" />
            <Stack.Screen name="menu" />
            <Stack.Screen
              name="item/[id]"
              options={{
                presentation: 'transparentModal',
                // The sheet animates itself (scrim + slide), in and out.
                animation: 'none',
                contentStyle: { backgroundColor: 'transparent' },
              }}
            />
            {/* Cart is opened after every dish added, so keep it a quick fade. */}
            <Stack.Screen name="cart" options={{ animation: 'fade', animationDuration: 200 }} />
            {/* Delivery: name, phone and address. */}
            <Stack.Screen name="customer" />
            <Stack.Screen
              name="bill/[no]"
              options={{
                gestureEnabled: false,
                animation: reduceMotion ? 'fade' : 'fade_from_bottom',
                animationDuration: 250,
              }}
            />
            {/* Dine In / Take Away tabs. Switching tabs happens inside the screen, without a transition. */}
            <Stack.Screen name="orders" />
            <Stack.Screen name="table/[no]" />
            {/* One screen per order number, so returning to an order finds it instead of stacking a copy. */}
            <Stack.Screen name="dine/[no]" dangerouslySingular={(_name, params) => String(params.no ?? '')} />
            <Stack.Screen name="closed" />
            {/* Opened from the Home menu button. */}
            <Stack.Screen name="manage/reports" />
            <Stack.Screen name="manage/cashflow" />
            <Stack.Screen name="manage/menu" />
            <Stack.Screen name="manage/dish" />
            <Stack.Screen name="manage/customers" />
            <Stack.Screen name="manage/settings" />
            <Stack.Screen
              name="order/[no]"
              options={{
                presentation: 'transparentModal',
                // The card animates itself (scale + fade), in and out.
                animation: 'none',
                contentStyle: { backgroundColor: 'transparent' },
              }}
            />
          </Stack>
        ) : (
          <View style={{ flex: 1, backgroundColor: colors.bg, alignItems: 'center', justifyContent: 'center' }}>
            <ActivityIndicator color={colors.red} size="large" />
          </View>
        )}
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
  },
});
