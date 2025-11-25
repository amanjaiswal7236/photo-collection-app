import { Tabs, useRouter, useSegments } from 'expo-router';
import React, { useEffect } from 'react';
import { View, ActivityIndicator, Text } from 'react-native';

import { HapticTab } from '@/components/haptic-tab';
import { IconSymbol } from '@/components/ui/icon-symbol';
import { Colors } from '@/constants/theme';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { useAuth } from '@/lib/auth-context';
import { Ionicons } from '@expo/vector-icons';
import { AppHeader } from '@/components/app-header';

function ProtectedTabs() {
  const { user, isLoading } = useAuth();
  const router = useRouter();
  const segments = useSegments();
  const colorScheme = useColorScheme();

  useEffect(() => {
    console.log('[Tabs] Auth state:', { isLoading, hasUser: !!user, userEmail: user?.email });
    
    if (!isLoading) {
      if (!user) {
        console.log('[Tabs] No user, redirecting to signin');
        // Small delay to prevent race condition
        const timer = setTimeout(() => {
          router.replace('/(auth)/signin');
        }, 100);
        return () => clearTimeout(timer);
      } else {
        console.log('[Tabs] User authenticated:', user.email);
      }
    }
  }, [user, isLoading, router]);

  if (isLoading) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center' }}>
        <ActivityIndicator size="large" />
      </View>
    );
  }

  if (!user) {
    return null;
  }

  return (
    <View style={{ flex: 1 }}>
      <AppHeader />
      <Tabs
        screenOptions={{
          tabBarActiveTintColor: Colors[colorScheme ?? 'light'].tint,
          headerShown: false,
          tabBarButton: HapticTab,
        }}>
        <Tabs.Screen
          name="index"
          options={{
            title: 'Upload',
            tabBarIcon: ({ color }) => <Ionicons name="cloud-upload" size={24} color={color} />,
          }}
        />
        <Tabs.Screen
          name="gallery"
          options={{
            title: 'Gallery',
            tabBarIcon: ({ color }) => <Ionicons name="grid" size={24} color={color} />,
          }}
        />
      </Tabs>
    </View>
  );
}

export default function TabLayout() {
  return <ProtectedTabs />;
}
