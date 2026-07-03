import React, { useContext, useEffect, useState } from 'react';
import { View, Text, StyleSheet, SafeAreaView, TouchableOpacity, Alert, ActivityIndicator, Platform } from 'react-native';
import { AppContext } from '../context/AppContext';
import client from '../api/client';
import { getSocket } from '../api/socket';

const AnalysisScreen = ({ navigation }) => {
  const { isDarkMode } = useContext(AppContext);
  const theme = isDarkMode ? styles.dark : styles.light;
  const [statusText, setStatusText] = useState('카메라가 켜지는 중입니다.');
  const [progressData, setProgressData] = useState(null);

  useEffect(() => {
    const socket = getSocket();
    if (!socket) return;

    const handleProgress = (data) => {
      setStatusText('자세 분석 중...');
      setProgressData(data);
    };

    const handleResult = (data) => {
      // Navigate to report with data
      navigation.replace('Report', { result: data });
    };

    const handleError = (data) => {
      Alert.alert('에러', '운동 분석 중 에러가 발생했습니다.');
    };

    socket.on('workout_progress', handleProgress);
    socket.on('workout_result', handleResult);
    socket.on('workout_error', handleError);

    return () => {
      socket.off('workout_progress', handleProgress);
      socket.off('workout_result', handleResult);
      socket.off('workout_error', handleError);
    };
  }, [navigation]);

  const stopWorkout = async () => {
    try {
      await client.post('/stop-workout');
      // If manually stopped, it should eventually trigger workout_result or we can just go back
      setStatusText('운동 완료! AI가 데이터를 종합하여 분석 중입니다... ⏳');
    } catch (error) {
      console.error(error);
      Alert.alert('오류', '정지 요청 실패');
    }
  };

  return (
    <SafeAreaView style={[styles.container, theme.background]}>
      <View style={styles.header}>
        <Text style={[styles.headerLogo, theme.text]}>홀트 어시스턴트</Text>
      </View>

      <View style={styles.content}>
        <View style={styles.centerArea}>
          <Text style={[styles.mainTitle, theme.text]}>분석 진행 중</Text>
          
          <View style={[styles.statusBox, theme.cardBackground, { borderColor: isDarkMode ? '#CCFF00' : '#000000' }]}>
            <ActivityIndicator size="small" color={isDarkMode ? '#CCFF00' : '#000000'} style={{ marginRight: 15 }} />
            <Text style={[styles.statusText, theme.text]}>{statusText}</Text>
          </View>
          
          {progressData && (
            <View style={styles.progressContainer}>
              <Text style={[styles.progressLabel, theme.textSecondary]}>현재 진행 횟수</Text>
              <Text style={[styles.progressValue, theme.text]}>{progressData.reps || progressData.count || 0}</Text>
            </View>
          )}
        </View>

        <TouchableOpacity 
          style={styles.stopButton} 
          onPress={stopWorkout}
        >
          <Text style={styles.stopButtonText}>운동 강제 종료</Text>
        </TouchableOpacity>
      </View>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, paddingTop: Platform.OS === 'android' ? 25 : 0 },
  header: { paddingHorizontal: 20, paddingVertical: 15 },
  headerLogo: { fontSize: 16, fontWeight: '900', letterSpacing: 0.8 },
  content: { flex: 1, paddingHorizontal: 24, justifyContent: 'space-between', paddingBottom: 40 },
  centerArea: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  mainTitle: { fontSize: 36, fontWeight: '900', marginBottom: 40, letterSpacing: -1 },
  statusBox: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 24,
    paddingVertical: 20,
    borderRadius: 24,
    borderWidth: 1.5,
    width: '100%',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.1,
    shadowRadius: 8,
    elevation: 3,
  },
  statusText: { fontSize: 18, fontWeight: '800' },
  progressContainer: { alignItems: 'center', marginTop: 50 },
  progressLabel: { fontSize: 14, fontWeight: '700', textTransform: 'uppercase', marginBottom: 10 },
  progressValue: { fontSize: 80, fontWeight: '900', letterSpacing: -2 },
  stopButton: {
    backgroundColor: '#FF3B30',
    borderRadius: 30,
    height: 64,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#FF3B30',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 6,
    elevation: 4,
  },
  stopButtonText: { color: '#FFFFFF', fontSize: 18, fontWeight: '900', letterSpacing: 0.5 },

  dark: {
    background: { backgroundColor: '#000000' },
    text: { color: '#FFFFFF' },
    textSecondary: { color: '#8E8E93' },
    cardBackground: { backgroundColor: '#1C1C1E' },
  },
  light: {
    background: { backgroundColor: '#F2F2F7' },
    text: { color: '#000000' },
    textSecondary: { color: '#8E8E93' },
    cardBackground: { backgroundColor: '#FFFFFF' },
  }
});

export default AnalysisScreen;
