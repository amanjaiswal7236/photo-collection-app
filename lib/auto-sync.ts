import NetInfo from '@react-native-community/netinfo';
import { syncPendingSubmissions } from './offline-storage';
import { useAuth } from './auth-context';

export function setupAutoSync() {
  // Sync when app comes online
  const unsubscribe = NetInfo.addEventListener((state) => {
    if (state.isConnected) {
      // Get token from auth context - this will be called from a component
      syncPendingSubmissions(null).catch(console.error);
    }
  });

  // Also sync periodically when online
  const interval = setInterval(() => {
    NetInfo.fetch().then((state) => {
      if (state.isConnected) {
        syncPendingSubmissions(null).catch(console.error);
      }
    });
  }, 60000); // Every minute

  return () => {
    unsubscribe();
    clearInterval(interval);
  };
}

