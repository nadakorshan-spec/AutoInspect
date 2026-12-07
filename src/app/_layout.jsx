import React from 'react';
import { View, StyleSheet } from 'react-native';
import { Tabs } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { Ionicons } from '@expo/vector-icons';
import { SQLiteProvider } from 'expo-sqlite';
import { SafeAreaProvider, useSafeAreaInsets,} from 'react-native-safe-area-context';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import * as Notifications from 'expo-notifications';

import { initializeDatabase } from '../database/database';
import { COLORS } from '../constants/theme';


// Notification settings
Notifications.setNotificationHandler({
  handleNotification: async () => ({
    shouldShowBanner: true,
    shouldShowList: true,
    shouldPlaySound: true,
    shouldSetBadge: false,
  }),
});


// Tab icon component
function TabIcon({ name, focused, color }) {
  return (
    <View style={[
      styles.iconWrap,
      focused && styles.iconWrapActive
    ]}>
      <Ionicons name={name} size={22} color={color} />
    </View>
  );
}


// Tab navigation
function AppTabs() {
  const insets = useSafeAreaInsets();
  const bottomPadding = Math.max(insets.bottom, 10);
  const tabBarHeight = 54 + 8 + bottomPadding;

  return (
    <Tabs
      screenOptions={{
        headerStyle: {
          backgroundColor: COLORS.background
        },
        headerShadowVisible: false,
        headerTintColor: COLORS.darkText,
        headerTitleStyle: {
          fontWeight: '800',
          fontSize: 20
        },
        tabBarActiveTintColor: COLORS.primary,
        tabBarInactiveTintColor: '#9A95A8',
        tabBarStyle: [
          styles.tabBar,
          {
            height: tabBarHeight,
            paddingBottom: bottomPadding
          }
        ],
        tabBarLabelStyle: styles.tabLabel,
        tabBarHideOnKeyboard: true,
      }}
    >

      <Tabs.Screen
        name="index"
        options={{
          title: 'Vehicles',
          tabBarIcon: ({ focused, color }) => (
            <TabIcon
              name={focused ? 'car-sport' : 'car-sport-outline'}
              focused={focused}
              color={color}
            />
          ),
        }}
      />

      <Tabs.Screen
        name="management"
        options={{
          title: 'Management',
          tabBarIcon: ({ focused, color }) => (
            <TabIcon
              name={focused ? 'construct' : 'construct-outline'}
              focused={focused}
              color={color}
            />
          ),
        }}
      />

      <Tabs.Screen
        name="inspections"
        options={{
          title: 'Inspections',
          tabBarIcon: ({ focused, color }) => (
            <TabIcon
              name={focused ? 'clipboard' : 'clipboard-outline'}
              focused={focused}
              color={color}
            />
          ),
        }}
      />

      <Tabs.Screen
        name="dashboard"
        options={{
          title: 'Dashboard',
          tabBarIcon: ({ focused, color }) => (
            <TabIcon
              name={focused ? 'stats-chart' : 'stats-chart-outline'}
              focused={focused}
              color={color}
            />
          ),
        }}
      />

    </Tabs>
  );
}


// Root layout
export default function RootLayout() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      <SafeAreaProvider>
        <SQLiteProvider
          databaseName="autoinspect.db"
          onInit={initializeDatabase}
        >
          <StatusBar style="dark" />
          <AppTabs />
        </SQLiteProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}


// Styles
const styles = StyleSheet.create({
  tabBar: {
    backgroundColor: COLORS.white,
    borderTopColor: '#EFEAFB',
    borderTopWidth: 1,
    paddingTop: 8,
  },
  tabLabel: {
    fontSize: 11,
    fontWeight: '700',
  },
  iconWrap: {
    width: 42,
    height: 34,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  iconWrapActive: {
    backgroundColor: COLORS.lavender,
  },
});