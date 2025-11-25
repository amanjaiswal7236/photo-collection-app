import Constants from 'expo-constants';
import { Platform } from 'react-native';

// Mobile Backend API Configuration
// Production: https://mobile-backend-yeao.onrender.com
// Development: Uses local IP or localhost
const getApiBaseUrl = () => {
  // Check execution environment - more reliable than __DEV__
  const executionEnvironment = Constants.executionEnvironment;
  const isProduction = executionEnvironment === 'standalone' || executionEnvironment === 'storeClient';
  
  // In production builds, always use production URL
  if (isProduction) {
    return 'https://mobile-backend-yeao.onrender.com';
  }
  
  // Also check if not in __DEV__ mode (fallback check)
  if (!__DEV__) {
    return 'https://mobile-backend-yeao.onrender.com';
  }
  
  // Development mode: use dev backend
  // Check if API URL is set in app config
  const configUrl = Constants.expoConfig?.extra?.apiUrl;
  if (configUrl) return configUrl;
  
  // For web, localhost works
  if (Platform.OS === 'web') {
    return 'http://localhost:5000';
  }
  
  // For mobile devices, use your computer's IP address
  // Your IP address: 172.50.25.51 (from ipconfig)
  // This points to mobile-backend running on port 5000
  return 'http://172.50.25.51:5000';
};

const API_BASE_URL = getApiBaseUrl();

export interface ApiError {
  message: string;
  error?: string;
  details?: any;
}

// Removed throwIfResNotOk - error handling is now in apiRequest

export async function apiRequest<T = any>(
  method: string,
  endpoint: string,
  data?: any,
  token?: string | null,
  isFormData?: boolean
): Promise<T> {
  const headers: Record<string, string> = {};
  
  if (!isFormData && data) {
    headers['Content-Type'] = 'application/json';
  }
  
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const url = endpoint.startsWith('http') ? endpoint : `${API_BASE_URL}${endpoint}`;

  console.log(`[API] ${method} ${url}`, { hasData: !!data, hasToken: !!token });

  try {
    const fetchOptions: RequestInit = {
      method,
      headers,
      body: isFormData ? data : (data ? JSON.stringify(data) : undefined),
    };

    // Add credentials for CORS
    if (Platform.OS === 'web') {
      fetchOptions.credentials = 'include';
    }

    const res = await fetch(url, fetchOptions);

    if (!res.ok) {
      const errorText = await res.text();
      console.error(`[API] Error response: ${res.status} ${res.statusText}`, errorText);
      let errorMessage = `Server returned ${res.status}: ${res.statusText}`;
      
      try {
        const errorData = JSON.parse(errorText);
        errorMessage = errorData.error || errorData.message || errorMessage;
      } catch {
        errorMessage = errorText || errorMessage;
      }
      
      throw new Error(errorMessage);
    }
    
    return await res.json();
  } catch (error: any) {
    console.error('[API Error]', {
      message: error.message,
      url,
      method,
      error: error.toString(),
    });
    
    // Provide more helpful error messages
    if (error.message?.includes('Network request failed') || 
        error.message?.includes('Failed to fetch') ||
        error.message?.includes('Premature close') ||
        error.message?.includes('canceled')) {
      throw new Error(
        `Cannot connect to server at ${API_BASE_URL}. ` +
        `Make sure:\n` +
        `1. The server is running on port 5000\n` +
        `2. The server is accessible from your device\n` +
        `3. Both devices are on the same network\n` +
        `4. Firewall allows connections on port 5000`
      );
    }
    
    throw error;
  }
}

export const api = {
  get: <T = any>(endpoint: string, token?: string | null) =>
    apiRequest<T>('GET', endpoint, undefined, token),
  
  post: <T = any>(endpoint: string, data?: any, token?: string | null, isFormData?: boolean) =>
    apiRequest<T>('POST', endpoint, data, token, isFormData),
  
  delete: <T = any>(endpoint: string, token?: string | null) =>
    apiRequest<T>('DELETE', endpoint, undefined, token),
};

// Fetch active activity categories (public endpoint)
export async function fetchActivityCategories(): Promise<string[]> {
  try {
    const response = await apiRequest<{ categories: string[] }>('GET', '/api/activity-categories');
    return response.categories || [];
  } catch (error: any) {
    console.error('Failed to fetch activity categories:', error);
    // Fallback to default categories if API fails
    return [
      'Sports Day',
      'Science Exhibition',
      'Community Visit',
      'Art & Craft',
      'Cultural Event',
      'Field Trip',
      'Workshop',
      'Other',
    ];
  }
}

