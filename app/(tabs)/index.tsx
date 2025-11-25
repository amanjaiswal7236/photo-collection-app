import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Alert,
  ActivityIndicator,
  Platform,
} from 'react-native';
import { useRouter } from 'expo-router';
import { useMutation, useQueryClient, useQuery } from '@tanstack/react-query';
import * as Location from 'expo-location';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '@/lib/auth-context';
import { api, fetchActivityCategories } from '@/lib/api-client';
import { MediaCapture } from '@/components/media-capture';
import { VoiceRecorder } from '@/components/voice-recorder';
import { DateRangePicker } from '@/components/date-range-picker';
import { SuccessModal } from '@/components/success-modal';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { Colors } from '@/constants/theme';
import { savePendingSubmission } from '@/lib/offline-storage';
import NetInfo from '@react-native-community/netinfo';

export default function UploadScreen() {
  const [schoolName, setSchoolName] = useState('');
  const [projectName, setProjectName] = useState('');
  const [dateRangeStart, setDateRangeStart] = useState('');
  const [dateRangeEnd, setDateRangeEnd] = useState('');
  const [activityCategory, setActivityCategory] = useState('');
  const [textNotes, setTextNotes] = useState('');
  const [mediaFiles, setMediaFiles] = useState<{ uri: string; type: string; name: string }[]>([]);
  const [audioUri, setAudioUri] = useState<string | null>(null);
  const [isRecording, setIsRecording] = useState(false);
  const [activeTab, setActiveTab] = useState<'text' | 'audio'>('text');
  const [uploadProgress, setUploadProgress] = useState(0);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [showCategoryPicker, setShowCategoryPicker] = useState(false);
  const [showSuccessModal, setShowSuccessModal] = useState(false);
  const [successMessage, setSuccessMessage] = useState('');

  const { token } = useAuth();
  const router = useRouter();
  const queryClient = useQueryClient();
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? 'light'];

  // Fetch activity categories from API
  const { data: activityCategories = [] } = useQuery({
    queryKey: ['activity-categories'],
    queryFn: fetchActivityCategories,
    staleTime: 5 * 60 * 1000, // Cache for 5 minutes
  });

  const getCurrentLocation = async (): Promise<{ latitude: string; longitude: string }> => {
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') {
        return { latitude: '', longitude: '' };
      }

      const location = await Location.getCurrentPositionAsync({});
      return {
        latitude: location.coords.latitude.toString(),
        longitude: location.coords.longitude.toString(),
      };
    } catch (error) {
      return { latitude: '', longitude: '' };
    }
  };

  const handleSubmit = async () => {
    // Validation
    if (!projectName.trim()) {
      Alert.alert('Error', 'Project name is required');
      return;
    }
    if (!schoolName.trim()) {
      Alert.alert('Error', 'School name is required');
      return;
    }
    if (!dateRangeStart || !dateRangeEnd) {
      Alert.alert('Error', 'Date range is required');
      return;
    }
    if (!activityCategory) {
      Alert.alert('Error', 'Activity category is required');
      return;
    }
    if (isRecording) {
      Alert.alert('Error', 'Please stop the audio recording before submitting');
      return;
    }

    setIsSubmitting(true);

    try {
      const location = await getCurrentLocation();
      const networkState = await NetInfo.fetch();

      // Create FormData
      const formData = new FormData() as any;

      formData.append('schoolName', schoolName);
      formData.append('projectName', projectName);
      formData.append('dateRangeStart', dateRangeStart);
      formData.append('dateRangeEnd', dateRangeEnd);
      formData.append('activityCategory', activityCategory);
      if (textNotes) {
        formData.append('textNotes', textNotes);
      }
      if (location.latitude) {
        formData.append('latitude', location.latitude);
      }
      if (location.longitude) {
        formData.append('longitude', location.longitude);
      }

      // Append media files
      for (const file of mediaFiles) {
        // For React Native, we need to use the file URI directly
        // The backend will handle the file upload
        formData.append('mediaFiles', {
          uri: Platform.OS === 'ios' ? file.uri.replace('file://', '') : file.uri,
          type: file.type === 'video' ? 'video/mp4' : 'image/jpeg',
          name: file.name || `media-${Date.now()}.${file.type === 'video' ? 'mp4' : 'jpg'}`,
        } as any);
      }

      // Append audio file
      if (audioUri) {
        // Determine file extension and MIME type based on platform
        const audioExtension = Platform.OS === 'ios' ? '.m4a' : '.mp3';
        const audioMimeType = Platform.OS === 'ios' ? 'audio/m4a' : 'audio/mpeg';
        const audioFileName = `voice-note${audioExtension}`;
        
        formData.append('audioNote', {
          uri: Platform.OS === 'ios' ? audioUri.replace('file://', '') : audioUri,
          type: audioMimeType,
          name: audioFileName,
        } as any);
      }

      if (!networkState.isConnected) {
        // Save offline
        await savePendingSubmission({
          schoolName,
          projectName,
          dateRangeStart,
          dateRangeEnd,
          activityCategory,
          textNotes,
          mediaFiles,
          audioUri,
          location,
        });
        setSuccessMessage('Your submission has been saved offline and will be uploaded when you\'re back online.');
        setShowSuccessModal(true);
        resetForm();
        return;
      }

      // Upload online
      await api.post('/api/submissions', formData, token, true);
      
      queryClient.invalidateQueries({ queryKey: ['/api/submissions'] });
      setSuccessMessage('Your submission has been uploaded successfully!');
      resetForm();
      setShowSuccessModal(true);
    } catch (error: any) {
      Alert.alert('Error', error.message || 'Failed to upload submission');
    } finally {
      setIsSubmitting(false);
      setUploadProgress(0);
    }
  };

  const resetForm = () => {
    setSchoolName('');
    setProjectName('');
    setDateRangeStart('');
    setDateRangeEnd('');
    setActivityCategory('');
    setTextNotes('');
    setMediaFiles([]);
    setAudioUri(null);
    setIsRecording(false);
  };

  return (
    <ScrollView
      style={[styles.container, { backgroundColor: colors.background }]}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.header}>
        <Text style={[styles.title, { color: colors.text }]}>Upload Content</Text>
        <Text style={[styles.subtitle, { color: colors.tabIconDefault }]}>
          Share your school and project activities
        </Text>
      </View>

      {isSubmitting && uploadProgress > 0 && (
        <View style={[styles.progressContainer, { backgroundColor: colors.background, borderColor: colors.tabIconDefault }]}>
          <View style={styles.progressHeader}>
            <Text style={[styles.progressText, { color: colors.text }]}>Uploading...</Text>
            <Text style={[styles.progressPercent, { color: colors.tabIconDefault }]}>{uploadProgress}%</Text>
          </View>
          <View style={[styles.progressBar, { backgroundColor: colors.tabIconDefault + '20' }]}>
            <View style={[styles.progressFill, { width: `${uploadProgress}%`, backgroundColor: colors.tint }]} />
          </View>
        </View>
      )}

      <View style={[styles.card, { backgroundColor: colors.background, borderColor: colors.tabIconDefault }]}>
        <Text style={[styles.cardTitle, { color: colors.text }]}>Project Details</Text>
        
        <View style={styles.inputContainer}>
          <Text style={[styles.label, { color: colors.text }]}>Project Name *</Text>
          <TextInput
            style={[styles.input, { backgroundColor: colors.background, color: colors.text, borderColor: colors.tabIconDefault }]}
            placeholder="e.g., Annual Science Fair 2025"
            placeholderTextColor={colors.tabIconDefault}
            value={projectName}
            onChangeText={setProjectName}
          />
        </View>

        <View style={styles.inputContainer}>
          <Text style={[styles.label, { color: colors.text }]}>School / Organization Name *</Text>
          <TextInput
            style={[styles.input, { backgroundColor: colors.background, color: colors.text, borderColor: colors.tabIconDefault }]}
            placeholder="e.g., Springfield Elementary School"
            placeholderTextColor={colors.tabIconDefault}
            value={schoolName}
            onChangeText={setSchoolName}
          />
        </View>

        <View style={styles.inputContainer}>
          <Text style={[styles.label, { color: colors.text }]}>Activity Category *</Text>
          <TouchableOpacity
            style={[styles.selectButton, { backgroundColor: colors.background, borderColor: colors.tabIconDefault }]}
            onPress={() => setShowCategoryPicker(true)}
          >
            <Text style={[styles.selectText, { color: activityCategory ? colors.text : colors.tabIconDefault }]}>
              {activityCategory || 'Select a category'}
            </Text>
            <Ionicons name="chevron-down" size={20} color={colors.tabIconDefault} />
          </TouchableOpacity>
        </View>

        <DateRangePicker
          startDate={dateRangeStart}
          endDate={dateRangeEnd}
          onStartDateChange={setDateRangeStart}
          onEndDateChange={setDateRangeEnd}
        />
      </View>

      <View style={[styles.card, { backgroundColor: colors.background, borderColor: colors.tabIconDefault }]}>
        <Text style={[styles.cardTitle, { color: colors.text }]}>Media Upload</Text>
        <MediaCapture onMediaChange={setMediaFiles} existingFiles={mediaFiles} />
      </View>

      <View style={[styles.card, { backgroundColor: colors.background, borderColor: colors.tabIconDefault }]}>
        <Text style={[styles.cardTitle, { color: colors.text }]}>Notes</Text>
        
        <View style={styles.tabContainer}>
          <TouchableOpacity
            style={[styles.tab, activeTab === 'text' && styles.activeTab, { borderBottomColor: activeTab === 'text' ? colors.tint : 'transparent' }]}
            onPress={() => setActiveTab('text')}
          >
            <Text style={[styles.tabText, { color: activeTab === 'text' ? colors.tint : colors.tabIconDefault }]}>Text</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[styles.tab, activeTab === 'audio' && styles.activeTab, { borderBottomColor: activeTab === 'audio' ? colors.tint : 'transparent' }]}
            onPress={() => setActiveTab('audio')}
          >
            <Text style={[styles.tabText, { color: activeTab === 'audio' ? colors.tint : colors.tabIconDefault }]}>Audio</Text>
          </TouchableOpacity>
        </View>

        {activeTab === 'text' ? (
          <TextInput
            style={[styles.textArea, { backgroundColor: colors.background, color: colors.text, borderColor: colors.tabIconDefault }]}
            placeholder="Add any additional notes or descriptions..."
            placeholderTextColor={colors.tabIconDefault}
            value={textNotes}
            onChangeText={setTextNotes}
            multiline
            numberOfLines={5}
            textAlignVertical="top"
          />
        ) : (
          <VoiceRecorder 
            onRecordingComplete={setAudioUri} 
            currentAudioUri={audioUri || undefined}
            onRecordingStateChange={setIsRecording}
          />
        )}
      </View>

      <TouchableOpacity
        style={[styles.submitButton, { backgroundColor: colors.tint, opacity: (isSubmitting || isRecording) ? 0.6 : 1 }]}
        onPress={handleSubmit}
        disabled={isSubmitting || isRecording}
      >
        {isSubmitting ? (
          <ActivityIndicator color="#fff" />
        ) : (
          <Text style={styles.submitButtonText}>Submit</Text>
        )}
      </TouchableOpacity>

      {/* Category Picker Modal */}
      {showCategoryPicker && (
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, { backgroundColor: colors.background }]}>
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, { color: colors.text }]}>Select Category</Text>
              <TouchableOpacity onPress={() => setShowCategoryPicker(false)}>
                <Ionicons name="close" size={24} color={colors.text} />
              </TouchableOpacity>
            </View>
            <ScrollView>
              {activityCategories.map((category) => (
                <TouchableOpacity
                  key={category}
                  style={[styles.categoryItem, { borderBottomColor: colors.tabIconDefault + '20' }]}
                  onPress={() => {
                    setActivityCategory(category);
                    setShowCategoryPicker(false);
                  }}
                >
                  <Text style={[styles.categoryText, { color: colors.text }]}>{category}</Text>
                  {activityCategory === category && (
                    <Ionicons name="checkmark" size={20} color={colors.tint} />
                  )}
                </TouchableOpacity>
              ))}
            </ScrollView>
          </View>
        </View>
      )}

      <SuccessModal
        visible={showSuccessModal}
        onClose={() => {
          setShowSuccessModal(false);
          router.push('/(tabs)/gallery');
        }}
        title="Success!"
        message={successMessage}
        buttonText="View Gallery"
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  content: {
    padding: 20,
    paddingTop: 40,
    gap: 20,
    paddingBottom: 100,
  },
  header: {
    marginBottom: 12,
  },
  title: {
    fontSize: 32,
    fontWeight: 'bold',
    marginBottom: 4,
  },
  subtitle: {
    fontSize: 16,
  },
  progressContainer: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 16,
  },
  progressHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    marginBottom: 8,
  },
  progressText: {
    fontSize: 14,
    fontWeight: '600',
  },
  progressPercent: {
    fontSize: 14,
  },
  progressBar: {
    height: 8,
    borderRadius: 4,
    overflow: 'hidden',
  },
  progressFill: {
    height: '100%',
    borderRadius: 4,
  },
  card: {
    borderWidth: 1,
    borderRadius: 16,
    padding: 20,
    gap: 20,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 8,
    elevation: 2,
  },
  cardTitle: {
    fontSize: 20,
    fontWeight: 'bold',
  },
  inputContainer: {
    gap: 8,
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
  },
  input: {
    borderWidth: 1,
    borderRadius: 10,
    padding: 14,
    fontSize: 16,
    minHeight: 48,
  },
  selectButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderRadius: 8,
    padding: 12,
  },
  selectText: {
    fontSize: 16,
  },
  tabContainer: {
    flexDirection: 'row',
    borderBottomWidth: 1,
  },
  tab: {
    flex: 1,
    paddingVertical: 12,
    alignItems: 'center',
    borderBottomWidth: 2,
  },
  activeTab: {
    borderBottomWidth: 2,
  },
  tabText: {
    fontSize: 14,
    fontWeight: '600',
  },
  textArea: {
    borderWidth: 1,
    borderRadius: 8,
    padding: 12,
    fontSize: 16,
    minHeight: 100,
  },
  submitButton: {
    borderRadius: 12,
    padding: 18,
    alignItems: 'center',
    marginTop: 12,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 4,
  },
  submitButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
  modalOverlay: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  modalContent: {
    width: '90%',
    maxHeight: '70%',
    borderRadius: 12,
    overflow: 'hidden',
  },
  modalHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 20,
    borderBottomWidth: 1,
    borderBottomColor: '#e5e5e5',
  },
  modalTitle: {
    fontSize: 20,
    fontWeight: 'bold',
  },
  categoryItem: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: 16,
    borderBottomWidth: 1,
  },
  categoryText: {
    fontSize: 16,
  },
});
