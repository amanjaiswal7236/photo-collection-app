import React, { useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Image,
  ScrollView,
  Alert,
  ActivityIndicator,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { Colors } from '@/constants/theme';

interface MediaCaptureProps {
  onMediaChange: (files: { uri: string; type: string; name: string; duration?: number; fileSize?: number }[]) => void;
  existingFiles?: { uri: string; type: string; name: string; duration?: number; fileSize?: number }[];
}

export function MediaCapture({ onMediaChange, existingFiles = [] }: MediaCaptureProps) {
  const [mediaFiles, setMediaFiles] = useState<{ uri: string; type: string; name: string; duration?: number; fileSize?: number }[]>(existingFiles);
  const [isCameraLoading, setIsCameraLoading] = useState(false);
  const [isFilePickerLoading, setIsFilePickerLoading] = useState(false);
  const [cameraAction, setCameraAction] = useState<'photo' | 'video' | null>(null);
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? 'light'];

  // Sync with existingFiles when they change
  React.useEffect(() => {
    if (existingFiles.length !== mediaFiles.length || 
        existingFiles.some((file, index) => file.uri !== mediaFiles[index]?.uri)) {
      setMediaFiles(existingFiles);
    }
  }, [existingFiles]);

  const requestCameraPermission = async () => {
    try {
      const { status } = await ImagePicker.requestCameraPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert(
          'Camera Permission Required',
          'Please enable camera access in your device settings to capture photos and videos.'
        );
        return false;
      }
      return true;
    } catch (error) {
      console.error('[MediaCapture] Camera permission error:', error);
      Alert.alert('Error', 'Failed to request camera permission');
      return false;
    }
  };

  const requestMediaLibraryPermission = async () => {
    try {
      const { status } = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (status !== 'granted') {
        Alert.alert(
          'Media Library Permission Required',
          'Please enable media library access in your device settings to select photos and videos.'
        );
        return false;
      }
      return true;
    } catch (error) {
      console.error('[MediaCapture] Media library permission error:', error);
      Alert.alert('Error', 'Failed to request media library permission');
      return false;
    }
  };

  const handleCameraCapture = async (mediaType: 'photo' | 'video' = 'photo') => {
    const hasPermission = await requestCameraPermission();
    if (!hasPermission) return;

    setIsCameraLoading(true);
    setCameraAction(mediaType);
    try {
      const result = await ImagePicker.launchCameraAsync({
        mediaTypes: mediaType === 'video' ? 'videos' : 'images',
        allowsEditing: false,
        quality: mediaType === 'video' ? 0.7 : 0.9, // Lower quality for videos to reduce file size
        videoMaxDuration: mediaType === 'video' ? 120 : undefined, // 2 minutes max
        ...(mediaType === 'video' && ImagePicker.VideoQuality && { videoQuality: ImagePicker.VideoQuality.Medium }), // Medium quality for smaller files, only if available
      });

      if (!result.canceled && result.assets[0]) {
        const asset = result.assets[0];
        
        // Validate video duration (2 minutes = 120 seconds)
        if (mediaType === 'video' && asset.duration) {
          const durationSeconds = Math.round(asset.duration / 1000);
          if (durationSeconds > 120) {
            Alert.alert(
              'Video Too Long',
              `Video duration is ${durationSeconds} seconds. Maximum allowed duration is 2 minutes (120 seconds). Please record a shorter video.`
            );
            setIsCameraLoading(false);
            setCameraAction(null);
            return;
          }
        }

        // Check file size (warn if too large, but still allow upload)
        if (asset.fileSize && asset.fileSize > 30 * 1024 * 1024) { // 30MB warning
          Alert.alert(
            'Large File Size',
            `This file is ${(asset.fileSize / (1024 * 1024)).toFixed(1)}MB. Large files may take longer to upload.`,
            [{ text: 'OK' }]
          );
        }

        // Ensure we use the correct URI format for Android
        const fileUri = asset.uri.startsWith('file://') ? asset.uri : `file://${asset.uri}`;
        const newFile = {
          uri: fileUri,
          type: asset.type || (mediaType === 'video' ? 'video' : 'image'),
          name: asset.fileName || `media-${Date.now()}.${asset.type === 'video' ? 'mp4' : 'jpg'}`,
          duration: asset.duration,
          fileSize: asset.fileSize,
        };
        const updatedFiles = [...mediaFiles, newFile];
        setMediaFiles(updatedFiles);
        onMediaChange(updatedFiles);
      }
    } catch (error: any) {
      console.error('[MediaCapture] Camera capture error:', error);
      Alert.alert('Error', error.message || 'Failed to capture media. Please try again.');
    } finally {
      setIsCameraLoading(false);
      setCameraAction(null);
    }
  };

  const handleFilePicker = async () => {
    const hasPermission = await requestMediaLibraryPermission();
    if (!hasPermission) return;

    setIsFilePickerLoading(true);
    try {
      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images', 'videos'],
        allowsMultipleSelection: true,
        allowsEditing: false,
        quality: 0.7, // Lower quality for videos to reduce file size
        ...(ImagePicker.VideoQuality && { videoQuality: ImagePicker.VideoQuality.Medium }), // Medium quality for smaller files, only if available
      });

      if (!result.canceled && result.assets) {
        const validFiles: { uri: string; type: string; name: string; duration?: number; fileSize?: number }[] = [];
        
        for (const asset of result.assets) {
          // Validate video duration (2 minutes = 120 seconds)
          if (asset.type === 'video' && asset.duration) {
            const durationSeconds = Math.round(asset.duration / 1000);
            if (durationSeconds > 120) {
              Alert.alert(
                'Video Too Long',
                `The video "${asset.fileName || 'selected video'}" is ${durationSeconds} seconds long. Maximum allowed duration is 2 minutes (120 seconds). Please select a shorter video.`
              );
              continue; // Skip this video
            }
          }

          // Warn about large files
          if (asset.fileSize && asset.fileSize > 30 * 1024 * 1024) { // 30MB warning
            Alert.alert(
              'Large File Size',
              `The file "${asset.fileName || 'selected file'}" is ${(asset.fileSize / (1024 * 1024)).toFixed(1)}MB. Large files may take longer to upload.`,
              [{ text: 'OK' }]
            );
          }

          // Ensure we use the correct URI format for Android
          const fileUri = asset.uri.startsWith('file://') ? asset.uri : `file://${asset.uri}`;
          validFiles.push({
            uri: fileUri,
            type: asset.type || 'image',
            name: asset.fileName || `media-${Date.now()}.${asset.type === 'video' ? 'mp4' : 'jpg'}`,
            duration: asset.duration,
            fileSize: asset.fileSize,
          });
        }

        if (validFiles.length > 0) {
          const updatedFiles = [...mediaFiles, ...validFiles];
          setMediaFiles(updatedFiles);
          onMediaChange(updatedFiles);
        }
      }
    } catch (error: any) {
      console.error('[MediaCapture] File picker error:', error);
      Alert.alert('Error', error.message || 'Failed to pick media. Please try again.');
    } finally {
      setIsFilePickerLoading(false);
    }
  };

  const removeMedia = (index: number) => {
    const updatedFiles = mediaFiles.filter((_, i) => i !== index);
    setMediaFiles(updatedFiles);
    onMediaChange(updatedFiles);
  };

  const isVideo = (file: { type: string }) => file.type === 'video';

  return (
    <View style={styles.container}>
      {mediaFiles.length === 0 && (
        <TouchableOpacity
          style={[styles.placeholder, { borderColor: colors.tabIconDefault }]}
          onPress={handleFilePicker}
          disabled={isFilePickerLoading || isCameraLoading}
          activeOpacity={0.7}
        >
          {isFilePickerLoading ? (
            <ActivityIndicator size="large" color={colors.tint} />
          ) : (
            <>
              <View style={[styles.iconContainer, { backgroundColor: colors.tint + '20' }]}>
                <Ionicons name="images" size={32} color={colors.tint} />
              </View>
              <Text style={[styles.placeholderText, { color: colors.text }]}>
                Tap to Select Media
              </Text>
              <Text style={[styles.placeholderSubtext, { color: colors.tabIconDefault }]}>
                Choose photos or videos from your device
              </Text>
            </>
          )}
        </TouchableOpacity>
      )}

      {mediaFiles.length > 0 && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.scrollView}>
          {mediaFiles.map((file, index) => (
            <View key={index} style={styles.mediaItem}>
              {isVideo(file) ? (
                <View style={[styles.mediaPreview, { backgroundColor: colors.cardBackground }]}>
                  <Ionicons name="play-circle" size={40} color={colors.text} />
                </View>
              ) : (
                <Image 
                  source={{ uri: file.uri }} 
                  style={styles.mediaPreview}
                  onError={(e) => {
                    console.error('[MediaCapture] Image load error:', e.nativeEvent.error);
                    // Try alternative URI format if first fails
                    if (!file.uri.includes('file://')) {
                      console.log('Retrying with file:// prefix');
                    }
                  }}
                />
              )}
              <TouchableOpacity
                style={[styles.removeButton, { backgroundColor: colors.error }]}
                onPress={() => removeMedia(index)}
              >
                <Ionicons name="close" size={16} color={colors.background} />
              </TouchableOpacity>
            </View>
          ))}
        </ScrollView>
      )}

      <View style={styles.buttonRow}>
        <TouchableOpacity
          style={[
            styles.button, 
            { 
              backgroundColor: colors.background, 
              borderColor: colors.tabIconDefault,
              opacity: (isCameraLoading || isFilePickerLoading) && cameraAction !== 'photo' ? 0.5 : 1
            }
          ]}
          onPress={() => handleCameraCapture('photo')}
          disabled={isCameraLoading || isFilePickerLoading}
        >
          {isCameraLoading && cameraAction === 'photo' ? (
            <ActivityIndicator size="small" color={colors.tint} />
          ) : (
            <>
              <Ionicons name="camera" size={20} color={colors.tint} />
              <Text style={[styles.buttonText, { color: colors.tint }]}>Photo</Text>
            </>
          )}
        </TouchableOpacity>

        <TouchableOpacity
          style={[
            styles.button, 
            { 
              backgroundColor: colors.background, 
              borderColor: colors.tabIconDefault,
              opacity: (isCameraLoading || isFilePickerLoading) && cameraAction !== 'video' ? 0.5 : 1
            }
          ]}
          onPress={() => handleCameraCapture('video')}
          disabled={isCameraLoading || isFilePickerLoading}
        >
          {isCameraLoading && cameraAction === 'video' ? (
            <ActivityIndicator size="small" color={colors.tint} />
          ) : (
            <>
              <Ionicons name="videocam" size={20} color={colors.tint} />
              <Text style={[styles.buttonText, { color: colors.tint }]}>Video</Text>
            </>
          )}
        </TouchableOpacity>

        <TouchableOpacity
          style={[
            styles.button, 
            { 
              backgroundColor: colors.background, 
              borderColor: colors.tabIconDefault,
              opacity: (isCameraLoading || isFilePickerLoading) && !isFilePickerLoading ? 0.5 : 1
            }
          ]}
          onPress={handleFilePicker}
          disabled={isCameraLoading || isFilePickerLoading}
        >
          {isFilePickerLoading ? (
            <ActivityIndicator size="small" color={colors.tint} />
          ) : (
            <>
              <Ionicons name="images" size={20} color={colors.tint} />
              <Text style={[styles.buttonText, { color: colors.tint }]}>Choose Files</Text>
            </>
          )}
        </TouchableOpacity>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 16,
  },
  placeholder: {
    borderWidth: 2,
    borderStyle: 'dashed',
    borderRadius: 12,
    padding: 32,
    alignItems: 'center',
    justifyContent: 'center',
    minHeight: 200,
  },
  iconContainer: {
    width: 64,
    height: 64,
    borderRadius: 32,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  placeholderText: {
    fontSize: 18,
    fontWeight: '600',
    marginBottom: 4,
  },
  placeholderSubtext: {
    fontSize: 14,
  },
  scrollView: {
    marginVertical: 8,
  },
  mediaItem: {
    marginRight: 12,
    position: 'relative',
  },
  mediaPreview: {
    width: 120,
    height: 120,
    borderRadius: 8,
    resizeMode: 'cover',
    alignItems: 'center',
    justifyContent: 'center',
  },
  removeButton: {
    position: 'absolute',
    top: 8,
    right: 8,
    width: 24,
    height: 24,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonRow: {
    flexDirection: 'row',
    gap: 12,
    marginTop: 8,
  },
  button: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    padding: 14,
    borderRadius: 10,
    borderWidth: 1.5,
    minHeight: 48,
  },
  buttonText: {
    fontSize: 14,
    fontWeight: '600',
  },
});

