import React, { useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  Modal,
  ScrollView,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import DateTimePicker from '@react-native-community/datetimepicker';
import { useColorScheme } from '@/hooks/use-color-scheme';
import { Colors } from '@/constants/theme';

interface DateRangePickerProps {
  startDate: string;
  endDate: string;
  onStartDateChange: (date: string) => void;
  onEndDateChange: (date: string) => void;
}

export function DateRangePicker({
  startDate,
  endDate,
  onStartDateChange,
  onEndDateChange,
}: DateRangePickerProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [showStartPicker, setShowStartPicker] = useState(false);
  const [showEndPicker, setShowEndPicker] = useState(false);
  const colorScheme = useColorScheme();
  const colors = Colors[colorScheme ?? 'light'];

  const formatDate = (dateString: string) => {
    if (!dateString) return '';
    const date = new Date(dateString);
    return date.toLocaleDateString('en-US', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
    });
  };

  const handleStartDateChange = (event: any, selectedDate?: Date) => {
    setShowStartPicker(false);
    if (selectedDate) {
      onStartDateChange(selectedDate.toISOString().split('T')[0]);
    }
  };

  const handleEndDateChange = (event: any, selectedDate?: Date) => {
    setShowEndPicker(false);
    if (selectedDate) {
      onEndDateChange(selectedDate.toISOString().split('T')[0]);
    }
  };

  const handleQuickSelect = (days: number) => {
    const end = new Date();
    const start = new Date();
    start.setDate(start.getDate() - days);
    onStartDateChange(start.toISOString().split('T')[0]);
    onEndDateChange(end.toISOString().split('T')[0]);
  };

  const displayText =
    startDate && endDate
      ? `${formatDate(startDate)} - ${formatDate(endDate)}`
      : startDate
      ? `${formatDate(startDate)} - Select end date`
      : 'Select date range';

  return (
    <View style={styles.container}>
      <Text style={[styles.label, { color: colors.text }]}>Date Range *</Text>
      <TouchableOpacity
        style={[styles.button, { backgroundColor: colors.background, borderColor: colors.tabIconDefault }]}
        onPress={() => setIsOpen(true)}
      >
        <Text style={[styles.buttonText, { color: startDate && endDate ? colors.text : colors.tabIconDefault }]}>
          {displayText}
        </Text>
        <Ionicons name="calendar" size={20} color={colors.tabIconDefault} />
      </TouchableOpacity>

      <Modal
        visible={isOpen}
        animationType="slide"
        transparent={true}
        onRequestClose={() => setIsOpen(false)}
      >
        <View style={styles.modalOverlay}>
          <View style={[styles.modalContent, { backgroundColor: colors.background }]}>
            <View style={styles.modalHeader}>
              <Text style={[styles.modalTitle, { color: colors.text }]}>Select Date Range</Text>
              <TouchableOpacity onPress={() => setIsOpen(false)}>
                <Ionicons name="close" size={24} color={colors.text} />
              </TouchableOpacity>
            </View>

            <ScrollView style={styles.modalBody}>
              <View style={styles.quickSelectContainer}>
                <Text style={[styles.quickSelectLabel, { color: colors.tabIconDefault }]}>QUICK SELECT</Text>
                <View style={styles.quickSelectButtons}>
                  <TouchableOpacity
                    style={[styles.quickSelectButton, { backgroundColor: colors.background, borderColor: colors.tabIconDefault }]}
                    onPress={() => handleQuickSelect(7)}
                  >
                    <Text style={[styles.quickSelectText, { color: colors.text }]}>This Week</Text>
                  </TouchableOpacity>
                  <TouchableOpacity
                    style={[styles.quickSelectButton, { backgroundColor: colors.background, borderColor: colors.tabIconDefault }]}
                    onPress={() => handleQuickSelect(30)}
                  >
                    <Text style={[styles.quickSelectText, { color: colors.text }]}>This Month</Text>
                  </TouchableOpacity>
                </View>
              </View>

              <View style={styles.datePickerContainer}>
                <View style={styles.datePickerRow}>
                  <Text style={[styles.dateLabel, { color: colors.text }]}>Start Date</Text>
                  <TouchableOpacity
                    style={[styles.dateButton, { backgroundColor: colors.background, borderColor: colors.tabIconDefault }]}
                    onPress={() => setShowStartPicker(true)}
                  >
                    <Text style={[styles.dateButtonText, { color: startDate ? colors.text : colors.tabIconDefault }]}>
                      {startDate ? formatDate(startDate) : 'Select start date'}
                    </Text>
                    <Ionicons name="calendar-outline" size={20} color={colors.tabIconDefault} />
                  </TouchableOpacity>
                </View>

                <View style={styles.datePickerRow}>
                  <Text style={[styles.dateLabel, { color: colors.text }]}>End Date</Text>
                  <TouchableOpacity
                    style={[styles.dateButton, { backgroundColor: colors.background, borderColor: colors.tabIconDefault }]}
                    onPress={() => setShowEndPicker(true)}
                  >
                    <Text style={[styles.dateButtonText, { color: endDate ? colors.text : colors.tabIconDefault }]}>
                      {endDate ? formatDate(endDate) : 'Select end date'}
                    </Text>
                    <Ionicons name="calendar-outline" size={20} color={colors.tabIconDefault} />
                  </TouchableOpacity>
                </View>
              </View>

              {showStartPicker && (
                <DateTimePicker
                  value={startDate ? new Date(startDate) : new Date()}
                  mode="date"
                  display="default"
                  onChange={handleStartDateChange}
                />
              )}

              {showEndPicker && (
                <DateTimePicker
                  value={endDate ? new Date(endDate) : new Date()}
                  mode="date"
                  display="default"
                  onChange={handleEndDateChange}
                  minimumDate={startDate ? new Date(startDate) : undefined}
                />
              )}
            </ScrollView>

            <View style={styles.modalFooter}>
              <TouchableOpacity
                style={[styles.applyButton, { backgroundColor: colors.tint }]}
                onPress={() => setIsOpen(false)}
                disabled={!startDate || !endDate}
              >
                <Text style={styles.applyButtonText}>Apply</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 8,
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
  },
  button: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderRadius: 8,
    padding: 12,
  },
  buttonText: {
    fontSize: 16,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: 'rgba(0, 0, 0, 0.5)',
    justifyContent: 'flex-end',
  },
  modalContent: {
    borderTopLeftRadius: 20,
    borderTopRightRadius: 20,
    maxHeight: '80%',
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
  modalBody: {
    padding: 20,
  },
  quickSelectContainer: {
    marginBottom: 24,
  },
  quickSelectLabel: {
    fontSize: 12,
    fontWeight: '600',
    marginBottom: 12,
    letterSpacing: 1,
  },
  quickSelectButtons: {
    flexDirection: 'row',
    gap: 12,
  },
  quickSelectButton: {
    flex: 1,
    borderWidth: 1,
    borderRadius: 8,
    padding: 12,
    alignItems: 'center',
  },
  quickSelectText: {
    fontSize: 14,
    fontWeight: '600',
  },
  datePickerContainer: {
    gap: 16,
  },
  datePickerRow: {
    gap: 8,
  },
  dateLabel: {
    fontSize: 14,
    fontWeight: '600',
  },
  dateButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    borderWidth: 1,
    borderRadius: 8,
    padding: 12,
  },
  dateButtonText: {
    fontSize: 16,
  },
  modalFooter: {
    padding: 20,
    borderTopWidth: 1,
    borderTopColor: '#e5e5e5',
  },
  applyButton: {
    borderRadius: 8,
    padding: 16,
    alignItems: 'center',
  },
  applyButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: '600',
  },
});

