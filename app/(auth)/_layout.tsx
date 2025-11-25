import { Stack, useRouter, useSegments } from 'expo-router';
import { useEffect } from 'react';
import { useAuth } from '@/lib/auth-context';

export default function AuthLayout() {
  const { user, isLoading } = useAuth();
  const router = useRouter();

  // Redirect to tabs if already authenticated
  useEffect(() => {
    if (!isLoading && user) {
      console.log('[AuthLayout] User already authenticated, redirecting to tabs');
      router.replace('/(tabs)');
    }
  }, [user, isLoading, router]);

  return (
    <Stack>
      <Stack.Screen 
        name="signin" 
        options={{ 
          headerShown: false,
          presentation: 'card',
        }} 
      />
      <Stack.Screen 
        name="signup" 
        options={{ 
          headerShown: false,
          presentation: 'card',
        }} 
      />
    </Stack>
  );
}

