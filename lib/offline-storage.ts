import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';

const PENDING_SUBMISSIONS_KEY = 'pending_submissions';

export interface PendingSubmission {
  id: string;
  schoolName: string;
  projectName: string;
  dateRangeStart: string;
  dateRangeEnd: string;
  activityCategory: string;
  textNotes?: string;
  mediaFiles: { uri: string; type: string; name: string }[];
  audioUri?: string | null;
  location?: { latitude: string; longitude: string };
  timestamp: number;
}

export async function savePendingSubmission(data: Omit<PendingSubmission, 'id' | 'timestamp'>): Promise<void> {
  try {
    const existing = await getPendingSubmissions();
    const newSubmission: PendingSubmission = {
      ...data,
      id: Date.now().toString(),
      timestamp: Date.now(),
    };
    await AsyncStorage.setItem(
      PENDING_SUBMISSIONS_KEY,
      JSON.stringify([...existing, newSubmission])
    );
  } catch (error) {
    console.error('Error saving pending submission:', error);
    throw error;
  }
}

export async function getPendingSubmissions(): Promise<PendingSubmission[]> {
  try {
    const data = await AsyncStorage.getItem(PENDING_SUBMISSIONS_KEY);
    return data ? JSON.parse(data) : [];
  } catch (error) {
    console.error('Error getting pending submissions:', error);
    return [];
  }
}

export async function deletePendingSubmission(id: string): Promise<void> {
  try {
    const existing = await getPendingSubmissions();
    const filtered = existing.filter((sub) => sub.id !== id);
    await AsyncStorage.setItem(PENDING_SUBMISSIONS_KEY, JSON.stringify(filtered));
  } catch (error) {
    console.error('Error deleting pending submission:', error);
    throw error;
  }
}

export async function syncPendingSubmissions(token: string | null): Promise<void> {
  const submissions = await getPendingSubmissions();
  
  for (const submission of submissions) {
    try {
      const formData = new FormData() as any;

      formData.append('schoolName', submission.schoolName);
      formData.append('projectName', submission.projectName);
      formData.append('dateRangeStart', submission.dateRangeStart);
      formData.append('dateRangeEnd', submission.dateRangeEnd);
      formData.append('activityCategory', submission.activityCategory);
      if (submission.textNotes) {
        formData.append('textNotes', submission.textNotes);
      }
      if (submission.location?.latitude) {
        formData.append('latitude', submission.location.latitude);
      }
      if (submission.location?.longitude) {
        formData.append('longitude', submission.location.longitude);
      }

      // Append media files
      submission.mediaFiles.forEach((file) => {
        formData.append('mediaFiles', {
          uri: file.uri,
          type: file.type === 'video' ? 'video/mp4' : 'image/jpeg',
          name: file.name,
        } as any);
      });

      // Append audio file
      if (submission.audioUri) {
        // Determine file extension and MIME type based on platform or file extension
        // Check if URI contains file extension, otherwise use platform default
        const uriLower = submission.audioUri.toLowerCase();
        let audioExtension = '.mp3';
        let audioMimeType = 'audio/mpeg';
        
        if (uriLower.includes('.m4a') || uriLower.includes('.mp4')) {
          audioExtension = '.m4a';
          audioMimeType = 'audio/m4a';
        } else if (uriLower.includes('.mp3')) {
          audioExtension = '.mp3';
          audioMimeType = 'audio/mpeg';
        } else {
          // Default to platform-specific format
          audioExtension = Platform.OS === 'ios' ? '.m4a' : '.mp3';
          audioMimeType = Platform.OS === 'ios' ? 'audio/m4a' : 'audio/mpeg';
        }
        
        const audioFileName = `voice-note${audioExtension}`;
        
        formData.append('audioNote', {
          uri: submission.audioUri,
          type: audioMimeType,
          name: audioFileName,
        } as any);
      }

      const { api } = await import('./api-client');
      await api.post('/api/submissions', formData, token, true);
      
      // Delete after successful sync
      await deletePendingSubmission(submission.id);
    } catch (error) {
      console.error('Failed to sync submission:', error);
      // Continue with next submission
    }
  }
}

