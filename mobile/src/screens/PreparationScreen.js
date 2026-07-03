import React, { useContext, useState } from 'react';
import { View, Text, StyleSheet, SafeAreaView, TouchableOpacity, TextInput, Alert, Platform } from 'react-native';
import { AppContext } from '../context/AppContext';
import client from '../api/client';

const PreparationScreen = ({ navigation }) => {
  const { isDarkMode, userId } = useContext(AppContext);
  const theme = isDarkMode ? styles.dark : styles.light;
  const [reps, setReps] = useState('20');
  const [workoutType, setWorkoutType] = useState('스쿼트');
  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const workoutOptions = ['스쿼트', '푸쉬업', '런지', '윗몸일으키기', '팔벌려 뛰기'];

  const workoutProtocolMap = {
    '스쿼트': 'squat',
    '푸쉬업': 'pushup',
    '런지': 'lunge',
    '윗몸일으키기': 'situp',
    '팔벌려 뛰기': 'jumpingjack'
  };

  const startWorkout = async () => {
    try {
      const response = await client.post('/start-workout', {
        userId: userId,
        workout: workoutProtocolMap[workoutType] || workoutType,
        reps: reps
      });
      
      if (response.data.success) {
        // Go to Analysis Screen
        navigation.navigate('Analysis');
      } else {
        Alert.alert('오류', response.data.message || '시작할 수 없습니다.');
      }
    } catch (error) {
      console.error(error);
      Alert.alert('네트워크 오류', '서버에 연결할 수 없습니다.');
    }
  };

  return (
    <SafeAreaView style={[styles.container, theme.background]}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={[styles.headerLogo, theme.text]}>홀트 어시스턴트</Text>
      </View>

      <View style={styles.content}>
        <Text style={[styles.mainTitle, theme.text]}>운동 설정</Text>
        <Text style={[styles.subTitle, theme.textSecondary]}>진행할 운동 종목과 목표 횟수를 설정해주세요.</Text>

        <View style={[styles.selectedBox, { borderColor: isDarkMode ? '#CCFF00' : '#000000' }]}>
          <Text style={[styles.selectedTitle, { color: isDarkMode ? '#CCFF00' : '#000000' }]}>{workoutType} READY</Text>
          <Text style={styles.selectedDesc}>해당 종목의 AI 분석 모델이 실시간 가동됩니다.</Text>
        </View>

        <View style={[styles.card, theme.cardBackground]}>
          <Text style={[styles.cardTitle, theme.text]}>루틴 세팅</Text>
          <Text style={[styles.cardDesc, theme.textSecondary]}>목표 횟수를 설정하여 AI 카메라를 개방합니다.</Text>
          
          <Text style={[styles.label, theme.textSecondary]}>종목 선택</Text>
          <TouchableOpacity 
            style={[styles.dropdownButton, theme.inputBackground]} 
            onPress={() => setIsDropdownOpen(!isDropdownOpen)}
          >
            <Text style={[styles.inputText, theme.text]}>{workoutType}</Text>
            <Text style={[styles.inputText, theme.textSecondary]}>{isDropdownOpen ? '▲' : '▼'}</Text>
          </TouchableOpacity>

          {isDropdownOpen && (
            <View style={[styles.dropdownMenu, theme.inputBackground]}>
              {workoutOptions.map((item, index) => (
                <TouchableOpacity
                  key={item}
                  style={[
                    styles.dropdownItem,
                    index === workoutOptions.length - 1 ? { borderBottomWidth: 0 } : {}
                  ]}
                  onPress={() => {
                     setWorkoutType(item);
                     setIsDropdownOpen(false);
                  }}
                >
                  <Text style={[styles.dropdownItemText, workoutType === item ? { color: isDarkMode ? '#CCFF00' : '#000000', fontWeight: '900' } : theme.text]}>
                    {item}
                  </Text>
                </TouchableOpacity>
              ))}
            </View>
          )}

          <Text style={[styles.label, theme.textSecondary]}>목표 횟수 (REPS)</Text>
          <TextInput
            style={[styles.inputBox, theme.inputBackground, theme.text]}
            value={reps}
            onChangeText={setReps}
            keyboardType="numeric"
          />

          <TouchableOpacity 
            style={[styles.primaryButton, { backgroundColor: isDarkMode ? '#CCFF00' : '#000000' }]} 
            onPress={startWorkout}
          >
            <Text style={[styles.primaryButtonText, { color: isDarkMode ? '#000000' : '#FFFFFF' }]}>카메라 가동 시작</Text>
          </TouchableOpacity>

          <TouchableOpacity style={[styles.secondaryButton, theme.inputBackground]} onPress={() => navigation.goBack()}>
            <Text style={[styles.secondaryButtonText, theme.text]}>이전으로</Text>
          </TouchableOpacity>
        </View>
      </View>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: { flex: 1, paddingTop: Platform.OS === 'android' ? 25 : 0 },
  header: { paddingHorizontal: 20, paddingVertical: 15 },
  headerLogo: { fontSize: 16, fontWeight: '900', letterSpacing: 0.8 },
  content: { flex: 1, paddingHorizontal: 24, alignItems: 'flex-start', marginTop: 20 },
  mainTitle: { fontSize: 40, fontWeight: '900', marginBottom: 10, letterSpacing: -1 },
  subTitle: { fontSize: 15, fontWeight: '500', marginBottom: 30 },
  selectedBox: {
    borderWidth: 2,
    borderRadius: 24,
    padding: 24,
    width: '100%',
    marginBottom: 30,
    backgroundColor: 'transparent',
  },
  selectedTitle: { fontSize: 24, fontWeight: '900', letterSpacing: -0.5, marginBottom: 8, textTransform: 'uppercase' },
  selectedDesc: { fontSize: 14, color: '#8E8E93', fontWeight: '500' },
  card: {
    width: '100%',
    borderRadius: 24,
    padding: 24,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.04,
    shadowRadius: 8,
    elevation: 2,
  },
  cardTitle: { fontSize: 20, fontWeight: '900', letterSpacing: -0.5, marginBottom: 10 },
  cardDesc: { fontSize: 14, marginBottom: 24, fontWeight: '500' },
  label: { fontSize: 12, fontWeight: '700', marginBottom: 8, textTransform: 'uppercase' },
  dropdownButton: {
    height: 60,
    borderRadius: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 20,
    marginBottom: 15,
  },
  dropdownMenu: {
    borderRadius: 16,
    marginBottom: 20,
    overflow: 'hidden',
  },
  dropdownItem: {
    paddingVertical: 18,
    paddingHorizontal: 20,
    borderBottomWidth: 1,
    borderBottomColor: 'rgba(150, 150, 150, 0.1)',
  },
  dropdownItemText: {
    fontSize: 16,
    fontWeight: '700',
  },
  inputBox: {
    height: 60,
    borderRadius: 16,
    justifyContent: 'center',
    paddingHorizontal: 20,
    marginBottom: 30,
    fontSize: 18,
    fontWeight: '800',
  },
  inputText: { fontSize: 16, fontWeight: '700' },
  primaryButton: {
    borderRadius: 30,
    height: 60,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 10,
    marginBottom: 15,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 6,
    elevation: 4,
  },
  primaryButtonText: { fontSize: 18, fontWeight: '900', letterSpacing: 0.5 },
  secondaryButton: {
    borderRadius: 30,
    height: 60,
    justifyContent: 'center',
    alignItems: 'center',
  },
  secondaryButtonText: { fontSize: 16, fontWeight: '800' },

  dark: {
    background: { backgroundColor: '#000000' },
    text: { color: '#FFFFFF' },
    textSecondary: { color: '#8E8E93' },
    cardBackground: { backgroundColor: '#1C1C1E' },
    inputBackground: { backgroundColor: '#2C2C2E' },
  },
  light: {
    background: { backgroundColor: '#F2F2F7' },
    text: { color: '#000000' },
    textSecondary: { color: '#8E8E93' },
    cardBackground: { backgroundColor: '#FFFFFF' },
    inputBackground: { backgroundColor: '#E5E5EA' },
  }
});

export default PreparationScreen;
