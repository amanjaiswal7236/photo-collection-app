import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import { useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '@/lib/auth-context';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { Colors } from '@/constants/theme';

export function AppHeader() {
  const { user, signOut } = useAuth();
  const router = useRouter();
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? 'light'];

  const handleSignOut = () => {
    signOut();
    router.replace('/(auth)/signin');
  };

  return (
    <View style={[styles.header, { backgroundColor: colors.background, borderBottomColor: colors.tabIconDefault + '20' }]}>
      <View style={styles.headerLeft}>
        <View style={[styles.logo, { backgroundColor: colors.primary }]}>
          <Ionicons name="cloud-upload" size={24} color={colors.background} />
        </View>
        <View>
          <Text style={[styles.title, { color: colors.text }]}>Content Portal</Text>
          <Text style={[styles.subtitle, { color: colors.tabIconDefault }]}>Upload & Manage</Text>
        </View>
      </View>
      <TouchableOpacity
        style={styles.userButton}
        onPress={handleSignOut}
      >
        <Ionicons name="person-circle" size={24} color={colors.text} />
        <Text style={[styles.userName, { color: colors.text }]}>{user?.name}</Text>
      </TouchableOpacity>
    </View>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingTop: 30,
    paddingBottom: 12,
    borderBottomWidth: 1,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  logo: {
    width: 40,
    height: 40,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontSize: 18,
    fontWeight: 'bold',
  },
  subtitle: {
    fontSize: 12,
  },
  userButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  userName: {
    fontSize: 14,
    fontWeight: '600',
  },
});

