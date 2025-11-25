import React, { useState, useRef, useEffect } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Alert,
  Platform,
} from 'react-native';
import { Audio } from 'expo-av';
import { Ionicons } from '@expo/vector-icons';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { Colors } from '@/constants/theme';

interface VoiceRecorderProps {
  onRecordingComplete?: (audioUri: string | null) => void;
  currentAudioUri?: string;
  onRecordingStateChange?: (isRecording: boolean) => void;
}

export function VoiceRecorder({ onRecordingComplete, currentAudioUri, onRecordingStateChange }: VoiceRecorderProps) {
  const [isRecording, setIsRecording] = useState(false);
  const [audioUri, setAudioUri] = useState<string | null>(currentAudioUri || null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [recordingTime, setRecordingTime] = useState(0);
  const [sound, setSound] = useState<Audio.Sound | null>(null);
  const recordingRef = useRef<Audio.Recording | null>(null);
  const timerRef = useRef<NodeJS.Timeout | null>(null);

  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? 'light'];

  useEffect(() => {
    return () => {
      if (sound) {
        sound.unloadAsync();
      }
      if (recordingRef.current) {
        recordingRef.current.stopAndUnloadAsync();
      }
      if (timerRef.current) {
        clearInterval(timerRef.current);
      }
    };
  }, [sound]);

  useEffect(() => {
    if (currentAudioUri !== undefined) {
      const newAudioUri = currentAudioUri || null;
      setAudioUri(newAudioUri);
      
      // Reset recording state when audio is cleared externally (e.g., after form submission)
      if (!newAudioUri && isRecording) {
        // Stop any active recording if audio is cleared
        if (recordingRef.current) {
          recordingRef.current.stopAndUnloadAsync().catch(console.error);
          recordingRef.current = null;
        }
        setIsRecording(false);
        if (timerRef.current) {
          clearInterval(timerRef.current);
          timerRef.current = null;
        }
        setRecordingTime(0);
      }
    }
  }, [currentAudioUri, isRecording]);
  
  // Notify parent about recording state changes
  useEffect(() => {
    onRecordingStateChange?.(isRecording);
  }, [isRecording, onRecordingStateChange]);

  const startRecording = async () => {
    try {
      await Audio.requestPermissionsAsync();
      await Audio.setAudioModeAsync({
        allowsRecordingIOS: true,
        playsInSilentModeIOS: true,
      });

      // Use MP3 format for Android, M4A for iOS (both are supported by backend)
      let recordingOptions;
      if (Platform.OS === 'android') {
        recordingOptions = {
          ...Audio.RecordingOptionsPresets.HIGH_QUALITY,
          android: {
            extension: '.mp3',
            outputFormat: Audio.AndroidOutputFormat.MPEG_4,
            audioEncoder: Audio.AndroidAudioEncoder.AAC,
            sampleRate: 44100,
            numberOfChannels: 2,
            bitRate: 128000,
          },
        };
      } else if (Platform.OS === 'ios') {
        recordingOptions = {
          ...Audio.RecordingOptionsPresets.HIGH_QUALITY,
          ios: {
            extension: '.m4a',
            outputFormat: Audio.IOSOutputFormat.MPEG4AAC,
            audioQuality: Audio.IOSAudioQuality.HIGH,
            sampleRate: 44100,
            numberOfChannels: 2,
            bitRate: 128000,
          },
        };
      } else {
        recordingOptions = Audio.RecordingOptionsPresets.HIGH_QUALITY;
      }

      const { recording } = await Audio.Recording.createAsync(recordingOptions);
      
      recordingRef.current = recording;
      setIsRecording(true);
      setRecordingTime(0);
      onRecordingStateChange?.(true);

      timerRef.current = setInterval(() => {
        setRecordingTime((prev) => prev + 1);
      }, 1000) as any;
    } catch (error) {
      console.error('Recording error:', error);
      Alert.alert('Error', 'Failed to start recording');
    }
  };

  const stopRecording = async () => {
    if (!recordingRef.current) return;

    try {
      await recordingRef.current.stopAndUnloadAsync();
      const uri = recordingRef.current.getURI();
      
      if (uri) {
        setAudioUri(uri);
        onRecordingComplete?.(uri);
      }

      recordingRef.current = null;
      setIsRecording(false);
      onRecordingStateChange?.(false);
      
      if (timerRef.current) {
        clearInterval(timerRef.current);
        timerRef.current = null;
      }
    } catch (error) {
      Alert.alert('Error', 'Failed to stop recording');
    }
  };

  const togglePlayback = async () => {
    if (!audioUri) return;

    try {
      if (isPlaying && sound) {
        await sound.pauseAsync();
        setIsPlaying(false);
      } else {
        if (sound) {
          await sound.unloadAsync();
        }
        
        const { sound: newSound } = await Audio.Sound.createAsync(
          { uri: audioUri },
          { shouldPlay: true }
        );
        
        setSound(newSound);
        setIsPlaying(true);

        newSound.setOnPlaybackStatusUpdate((status) => {
          if (status.isLoaded) {
            if (status.didJustFinish) {
              setIsPlaying(false);
            }
            if (status.positionMillis && status.durationMillis) {
              setRecordingTime(Math.floor(status.durationMillis / 1000));
            }
          }
        });
      }
    } catch (error) {
      Alert.alert('Error', 'Failed to play audio');
    }
  };

  const deleteRecording = () => {
    if (sound) {
      sound.unloadAsync();
      setSound(null);
    }
    setAudioUri(null);
    setRecordingTime(0);
    setIsPlaying(false);
    onRecordingComplete?.(null);
  };

  const formatTime = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins}:${secs.toString().padStart(2, '0')}`;
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background, borderColor: colors.tabIconDefault }]}>
      <View style={styles.content}>
        {!audioUri ? (
          <>
            <TouchableOpacity
              style={[styles.recordButton, { backgroundColor: isRecording ? '#ef4444' : colors.tint }]}
              onPress={isRecording ? stopRecording : startRecording}
            >
              <Ionicons
                name={isRecording ? 'stop' : 'mic'}
                size={24}
                color="#fff"
              />
            </TouchableOpacity>
            <View style={styles.info}>
              <Text style={[styles.label, { color: colors.text }]}>
                {isRecording ? 'Recording...' : 'Tap to record voice note'}
              </Text>
              {isRecording && (
                <Text style={[styles.time, { color: colors.tabIconDefault }]}>
                  {formatTime(recordingTime)}
                </Text>
              )}
            </View>
          </>
        ) : (
          <>
            <TouchableOpacity
              style={[styles.playButton, { borderColor: colors.tabIconDefault }]}
              onPress={togglePlayback}
            >
              <Ionicons
                name={isPlaying ? 'pause' : 'play'}
                size={20}
                color={colors.tint}
              />
            </TouchableOpacity>
            <View style={styles.info}>
              <Text style={[styles.label, { color: colors.text }]}>Voice note recorded</Text>
              <Text style={[styles.time, { color: colors.tabIconDefault }]}>
                {formatTime(recordingTime)}
              </Text>
            </View>
            <TouchableOpacity
              style={styles.deleteButton}
              onPress={deleteRecording}
            >
              <Ionicons name="trash" size={20} color="#ef4444" />
            </TouchableOpacity>
          </>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 16,
  },
  content: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  recordButton: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
  },
  playButton: {
    width: 48,
    height: 48,
    borderRadius: 24,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  info: {
    flex: 1,
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
  },
  time: {
    fontSize: 12,
    marginTop: 4,
  },
  deleteButton: {
    padding: 8,
  },
});

