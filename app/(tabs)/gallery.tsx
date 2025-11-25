import React, { useState } from 'react';
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ScrollView,
  Image,
  ActivityIndicator,
  Alert,
  Modal,
} from 'react-native';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Ionicons } from '@expo/vector-icons';
import { useAuth } from '@/lib/auth-context';
import { api, fetchActivityCategories } from '@/lib/api-client';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { Colors } from '@/constants/theme';
import { Audio, Video } from 'expo-av';

interface Submission {
  id: string;
  schoolName: string;
  projectName: string;
  dateRangeStart: string;
  dateRangeEnd: string;
  activityCategory: string;
  mediaFiles: string[];
  textNotes?: string;
  audioNoteUrl?: string;
  latitude?: string;
  longitude?: string;
  createdAt: string;
}

export default function GalleryScreen() {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All Categories');
  const [selectedSubmission, setSelectedSubmission] = useState<Submission | null>(null);
  const [isDetailModalOpen, setIsDetailModalOpen] = useState(false);
  const [sound, setSound] = useState<Audio.Sound | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [playingVideoUrl, setPlayingVideoUrl] = useState<string | null>(null);

  const { token } = useAuth();
  const queryClient = useQueryClient();
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? 'light'];

  const { data: submissions = [], isLoading, error, refetch } = useQuery<Submission[]>({
    queryKey: ['/api/submissions', token],
    queryFn: async () => {
      if (!token) {
        throw new Error('No authentication token');
      }
      console.log('[Gallery] Fetching submissions with token:', token ? 'present' : 'missing');
      return api.get<Submission[]>('/api/submissions', token);
    },
    enabled: !!token, // Only run query when token exists
  });

  // Refetch when token becomes available
  React.useEffect(() => {
    if (token && !isLoading) {
      console.log('[Gallery] Token available, refetching submissions');
      refetch();
    }
  }, [token]);

  const filteredSubmissions = submissions.filter((submission) => {
    const matchesSearch =
      submission.schoolName.toLowerCase().includes(searchQuery.toLowerCase()) ||
      submission.projectName.toLowerCase().includes(searchQuery.toLowerCase());

    const matchesCategory =
      selectedCategory === 'All Categories' ||
      submission.activityCategory === selectedCategory;

    return matchesSearch && matchesCategory;
  });

  // Fetch activity categories from API
  const { data: categoriesData = [] } = useQuery({
    queryKey: ['activity-categories'],
    queryFn: fetchActivityCategories,
    staleTime: 5 * 60 * 1000, // Cache for 5 minutes
  });

  const activityCategories = ['All Categories', ...categoriesData];

  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  };

  // Helper function to detect video files from URLs (handles SAS URLs with query parameters)
  const isVideo = (url: string): boolean => {
    if (!url) return false;
    
    // Remove query parameters to check the actual file extension
    const urlWithoutQuery = url.split('?')[0];
    
    // Check for video file extensions
    const videoExtensions = ['.mp4', '.webm', '.mov', '.avi', '.mkv', '.flv', '.wmv', '.m4v'];
    return videoExtensions.some(ext => urlWithoutQuery.toLowerCase().endsWith(ext));
  };

  const handleDelete = async (id: string) => {
    Alert.alert(
      'Delete Submission',
      'Are you sure you want to delete this submission?',
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Delete',
          style: 'destructive',
          onPress: async () => {
            try {
              await api.delete(`/api/submissions/${id}`, token);
              queryClient.invalidateQueries({ queryKey: ['/api/submissions'] });
            } catch (error: any) {
              Alert.alert('Error', error.message || 'Failed to delete submission');
            }
          },
        },
      ]
    );
  };

  const handlePlayAudio = async (audioUrl: string) => {
    try {
      if (sound) {
        await sound.unloadAsync();
      }

      const { sound: newSound } = await Audio.Sound.createAsync(
        { uri: audioUrl },
        { shouldPlay: true }
      );

      setSound(newSound);
      setIsPlaying(true);

      newSound.setOnPlaybackStatusUpdate((status) => {
        if (status.isLoaded && status.didJustFinish) {
          setIsPlaying(false);
        }
      });
    } catch (error) {
      Alert.alert('Error', 'Failed to play audio');
    }
  };

  const stopAudio = async () => {
    if (sound) {
      await sound.unloadAsync();
      setSound(null);
      setIsPlaying(false);
    }
  };

  React.useEffect(() => {
    return () => {
      if (sound) {
        sound.unloadAsync();
      }
    };
  }, [sound]);

  // Stop video playback when modal closes
  React.useEffect(() => {
    if (!isDetailModalOpen) {
      setPlayingVideoUrl(null);
    }
  }, [isDetailModalOpen]);

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <View style={styles.header}>
        <Text style={[styles.title, { color: colors.text }]}>Gallery</Text>
        <Text style={[styles.subtitle, { color: colors.tabIconDefault }]}>
          Browse all submitted activities
        </Text>
      </View>

      <View style={[styles.searchContainer, { backgroundColor: colors.background, borderColor: colors.tabIconDefault }]}>
        <Ionicons name="search" size={20} color={colors.tabIconDefault} style={styles.searchIcon} />
        <TextInput
          style={[styles.searchInput, { color: colors.text }]}
          placeholder="Search by school or project name..."
          placeholderTextColor={colors.tabIconDefault}
          value={searchQuery}
          onChangeText={setSearchQuery}
        />
      </View>

      <View style={styles.filterContainer}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
          {activityCategories.map((category) => (
            <TouchableOpacity
              key={category}
              style={[
                styles.filterChip,
                selectedCategory === category && { backgroundColor: colors.tint },
                { borderColor: colors.tabIconDefault },
              ]}
              onPress={() => setSelectedCategory(category)}
            >
              <Text
                style={[
                  styles.filterChipText,
                  { color: selectedCategory === category ? colors.background : colors.text },
                ]}
              >
                {category}
              </Text>
            </TouchableOpacity>
          ))}
        </ScrollView>
      </View>

      {!token ? (
        <View style={styles.centerContainer}>
          <Ionicons name="lock-closed" size={64} color={colors.tabIconDefault} />
          <Text style={[styles.emptyText, { color: colors.tabIconDefault }]}>
            Authentication required
          </Text>
        </View>
      ) : error ? (
        <View style={styles.centerContainer}>
          <Ionicons name="alert-circle" size={64} color={colors.error} />
          <Text style={[styles.emptyText, { color: colors.error }]}>
            Error loading submissions
          </Text>
          <Text style={[styles.emptyText, { color: colors.tabIconDefault, fontSize: 12, marginTop: 8 }]}>
            {error instanceof Error ? error.message : 'Unknown error'}
          </Text>
        </View>
      ) : isLoading ? (
        <View style={styles.centerContainer}>
          <ActivityIndicator size="large" color={colors.tint} />
          <Text style={[styles.emptyText, { color: colors.tabIconDefault, marginTop: 16 }]}>
            Loading submissions...
          </Text>
        </View>
      ) : filteredSubmissions.length === 0 ? (
        <View style={styles.centerContainer}>
          <Ionicons name="search" size={64} color={colors.tabIconDefault} />
          <Text style={[styles.emptyText, { color: colors.tabIconDefault }]}>
            No submissions found
          </Text>
        </View>
      ) : (
        <ScrollView contentContainerStyle={styles.grid}>
          {filteredSubmissions.map((submission) => {
            const firstImage = submission.mediaFiles.find((url) => !isVideo(url));
            const firstVideo = submission.mediaFiles.find((url) => isVideo(url));

            return (
              <TouchableOpacity
                key={submission.id}
                style={[styles.card, { backgroundColor: colors.background, borderColor: colors.tabIconDefault }]}
                onPress={() => {
                  setSelectedSubmission(submission);
                  setIsDetailModalOpen(true);
                }}
              >
                {firstImage && (
                  <Image source={{ uri: firstImage }} style={styles.cardImage} />
                )}
                {!firstImage && firstVideo && (
                  <View style={[styles.cardImage, styles.videoPlaceholder, { backgroundColor: colors.cardBackground }]}>
                    <Ionicons name="play-circle" size={40} color={colors.text} />
                  </View>
                )}
                <View style={styles.cardContent}>
                  <Text style={[styles.cardTitle, { color: colors.text }]} numberOfLines={1}>
                    {submission.projectName}
                  </Text>
                  <Text style={[styles.cardSubtitle, { color: colors.tabIconDefault }]} numberOfLines={1}>
                    {submission.schoolName}
                  </Text>
                  <View style={styles.cardBadge}>
                    <Text style={[styles.badgeText, { color: colors.tint }]}>
                      {submission.activityCategory}
                    </Text>
                  </View>
                </View>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      )}

      {/* Detail Modal */}
      <Modal
        visible={isDetailModalOpen}
        animationType="slide"
        presentationStyle="pageSheet"
        onRequestClose={() => setIsDetailModalOpen(false)}
      >
        {selectedSubmission && (
          <View style={[styles.modalContainer, { backgroundColor: colors.background }]}>
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, { color: colors.text }]}>
                {selectedSubmission.projectName}
              </Text>
              <TouchableOpacity onPress={() => setIsDetailModalOpen(false)}>
                <Ionicons name="close" size={24} color={colors.text} />
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.modalBody}>
              <View style={styles.modalSection}>
                <Text style={[styles.modalLabel, { color: colors.text }]}>
                  {selectedSubmission.schoolName}
                </Text>
                <View style={styles.modalBadge}>
                  <Text style={[styles.modalBadgeText, { color: colors.tint }]}>
                    {selectedSubmission.activityCategory}
                  </Text>
                </View>
              </View>

              <View style={styles.modalSection}>
                <Text style={[styles.modalText, { color: colors.tabIconDefault }]}>
                  {formatDate(selectedSubmission.dateRangeStart)} -{' '}
                  {formatDate(selectedSubmission.dateRangeEnd)}
                </Text>
              </View>

              {selectedSubmission.mediaFiles.length > 0 && (
                <View style={styles.modalSection}>
                  <Text style={[styles.modalSectionTitle, { color: colors.text }]}>Media</Text>
                  <ScrollView showsVerticalScrollIndicator={false}>
                    {selectedSubmission.mediaFiles.map((url, index) => {
                      const isVideoFile = isVideo(url);
                      const isPlayingThisVideo = playingVideoUrl === url;
                      
                      return (
                        <View key={index} style={styles.mediaItem}>
                          {isVideoFile ? (
                            <View style={styles.videoContainer}>
                              {isPlayingThisVideo ? (
                                <View>
                                  <Video
                                    source={{ uri: url }}
                                    style={styles.videoPlayer}
                                    useNativeControls
                                    resizeMode="contain"
                                    shouldPlay
                                    onError={(error) => {
                                      console.error('Error playing video:', url, error);
                                      Alert.alert('Error', 'Failed to play video');
                                    }}
                                    onPlaybackStatusUpdate={(status) => {
                                      if (status.isLoaded && status.didJustFinish) {
                                        setPlayingVideoUrl(null);
                                      }
                                    }}
                                  />
                                  <TouchableOpacity
                                    style={[styles.stopVideoButton, { backgroundColor: colors.error }]}
                                    onPress={() => setPlayingVideoUrl(null)}
                                  >
                                    <Ionicons name="stop" size={20} color={colors.background} />
                                    <Text style={[styles.stopVideoButtonText, { color: colors.background }]}>Stop</Text>
                                  </TouchableOpacity>
                                </View>
                              ) : (
                                <TouchableOpacity
                                  style={[styles.videoPlaceholder, styles.mediaPreview, { backgroundColor: colors.cardBackground }]}
                                  onPress={() => setPlayingVideoUrl(url)}
                                >
                                  <Ionicons name="play-circle" size={40} color={colors.text} />
                                </TouchableOpacity>
                              )}
                            </View>
                          ) : (
                            <Image source={{ uri: url }} style={styles.mediaPreview} />
                          )}
                        </View>
                      );
                    })}
                  </ScrollView>
                </View>
              )}

              {selectedSubmission.audioNoteUrl && (
                <View style={styles.modalSection}>
                  <Text style={[styles.modalSectionTitle, { color: colors.text }]}>Voice Note</Text>
                  <TouchableOpacity
                    style={[styles.audioButton, { backgroundColor: colors.tint }]}
                    onPress={() => {
                      if (isPlaying) {
                        stopAudio();
                      } else {
                        handlePlayAudio(selectedSubmission.audioNoteUrl!);
                      }
                    }}
                  >
                    <Ionicons
                      name={isPlaying ? 'pause' : 'play'}
                      size={24}
                      color={colors.background}
                    />
                    <Text style={[styles.audioButtonText, { color: colors.background }]}>
                      {isPlaying ? 'Pause' : 'Play'} Audio
                    </Text>
                  </TouchableOpacity>
                </View>
              )}

              {selectedSubmission.textNotes && (
                <View style={styles.modalSection}>
                  <Text style={[styles.modalSectionTitle, { color: colors.text }]}>Notes</Text>
                  <Text style={[styles.modalText, { color: colors.text }]}>
                    {selectedSubmission.textNotes}
                  </Text>
                </View>
              )}

              <TouchableOpacity
                style={[styles.deleteButton, { backgroundColor: colors.error }]}
                onPress={() => {
                  setIsDetailModalOpen(false);
                  handleDelete(selectedSubmission.id);
                }}
              >
                <Ionicons name="trash" size={20} color={colors.background} />
                <Text style={[styles.deleteButtonText, { color: colors.background }]}>Delete Submission</Text>
              </TouchableOpacity>
            </ScrollView>
          </View>
        )}
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  header: {
    padding: 16,
    paddingBottom: 8,
  },
  title: {
    fontSize: 32,
    fontWeight: 'bold',
    marginBottom: 4,
  },
  subtitle: {
    fontSize: 16,
  },
  searchContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 8,
    marginHorizontal: 16,
    marginBottom: 16,
    paddingHorizontal: 12,
  },
  searchIcon: {
    marginRight: 8,
  },
  searchInput: {
    flex: 1,
    paddingVertical: 12,
    fontSize: 16,
  },
  filterContainer: {
    paddingHorizontal: 16,
    marginBottom: 16,
  },
  filterChip: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1,
    marginRight: 8,
  },
  filterChipText: {
    fontSize: 14,
    fontWeight: '600',
  },
  centerContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    gap: 16,
  },
  emptyText: {
    fontSize: 16,
  },
  grid: {
    padding: 16,
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 16,
  },
  card: {
    width: '47%',
    borderWidth: 1,
    borderRadius: 12,
    overflow: 'hidden',
  },
  cardImage: {
    width: '100%',
    height: 150,
    resizeMode: 'cover',
  },
  videoPlaceholder: {
    justifyContent: 'center',
    alignItems: 'center',
  },
  cardContent: {
    padding: 12,
    gap: 4,
  },
  cardTitle: {
    fontSize: 16,
    fontWeight: '600',
  },
  cardSubtitle: {
    fontSize: 14,
  },
  cardBadge: {
    marginTop: 8,
  },
  badgeText: {
    fontSize: 12,
    fontWeight: '600',
  },
  modalContainer: {
    flex: 1,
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
    fontSize: 24,
    fontWeight: 'bold',
    flex: 1,
  },
  modalBody: {
    flex: 1,
    padding: 20,
  },
  modalSection: {
    marginBottom: 24,
  },
  modalLabel: {
    fontSize: 18,
    fontWeight: '600',
    marginBottom: 8,
  },
  modalBadge: {
    alignSelf: 'flex-start',
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: 16,
    backgroundColor: '#f0f0f0',
    marginTop: 8,
  },
  modalBadgeText: {
    fontSize: 12,
    fontWeight: '600',
  },
  modalText: {
    fontSize: 14,
    lineHeight: 20,
  },
  modalSectionTitle: {
    fontSize: 16,
    fontWeight: '600',
    marginBottom: 12,
  },
  mediaItem: {
    marginBottom: 12,
  },
  mediaPreview: {
    width: '100%',
    height: 200,
    borderRadius: 8,
    resizeMode: 'cover',
  },
  videoContainer: {
    width: '100%',
    marginBottom: 12,
  },
  videoPlayer: {
    width: '100%',
    height: 250,
    borderRadius: 8,
  },
  stopVideoButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    padding: 12,
    borderRadius: 8,
    marginTop: 8,
  },
  stopVideoButtonText: {
    fontSize: 14,
    fontWeight: '600',
  },
  audioButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 12,
    borderRadius: 8,
  },
  audioButtonText: {
    fontSize: 16,
    fontWeight: '600',
  },
  deleteButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    padding: 16,
    borderRadius: 8,
    marginTop: 24,
  },
  deleteButtonText: {
    fontSize: 16,
    fontWeight: '600',
  },
});

