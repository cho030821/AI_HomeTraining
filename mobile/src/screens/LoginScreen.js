import React, { useState, useContext, useEffect } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet, SafeAreaView, KeyboardAvoidingView, Platform } from 'react-native';
import { AppContext } from '../context/AppContext';
import { setBaseUrl } from '../api/client';
import { initSocket } from '../api/socket';

const LoginScreen = ({ navigation }) => {
  const { userId, backendIp, saveSettings, isDarkMode } = useContext(AppContext);
  const [localUserId, setLocalUserId] = useState(userId || 'jaegyun');
  const HARDCODED_IP = 'https://attest-rhyme-amused.ngrok-free.dev';

  useEffect(() => {
    if (userId) setLocalUserId(userId);
  }, [userId]);

  const handleConnect = async () => {
    if (!localUserId) {
      alert('사용자 ID를 입력해주세요.');
      return;
    }
    
    // Save to global state and async storage
    await saveSettings(localUserId, HARDCODED_IP);
    
    // Initialize API & Socket
    setBaseUrl(HARDCODED_IP);
    initSocket(HARDCODED_IP);
    
    // Navigate to Dashboard
    navigation.replace('Dashboard');
  };

  const theme = isDarkMode ? styles.dark : styles.light;

  return (
    <SafeAreaView style={[styles.container, theme.background]}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.inner}>
        <View style={styles.headerSpacer} />
        <Text style={[styles.brandLogo, theme.text]}>홀트 어시스턴트</Text>
        <Text style={[styles.title, theme.text]}>연결 설정</Text>
        <Text style={[styles.subtitle, theme.textSecondary]}>테스트를 위한 사용자 계정을 입력해주세요.</Text>
        
        <View style={styles.inputContainer}>
          <Text style={[styles.label, theme.textSecondary]}>사용자 ID (라즈베리파이 연동)</Text>
          <TextInput
            style={[styles.input, theme.input]}
            value={localUserId}
            onChangeText={setLocalUserId}
            placeholder="사용자 ID 입력"
            placeholderTextColor="#8E8E93"
          />
        </View>

        <TouchableOpacity 
          style={[styles.button, { backgroundColor: isDarkMode ? '#CCFF00' : '#000000' }]} 
          onPress={handleConnect}
        >
          <Text style={[styles.buttonText, { color: isDarkMode ? '#000000' : '#FFFFFF' }]}>
            연결 및 시작하기
          </Text>
        </TouchableOpacity>
        <View style={styles.footerSpacer} />
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  inner: {
    flex: 1,
    paddingHorizontal: 24,
    justifyContent: 'center',
  },
  headerSpacer: {
    flex: 0.5,
  },
  brandLogo: {
    fontSize: 16,
    fontWeight: '900',
    letterSpacing: 1,
    marginBottom: 40,
    textTransform: 'uppercase',
  },
  title: {
    fontSize: 40,
    fontWeight: '900',
    letterSpacing: -1,
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 15,
    fontWeight: '500',
    marginBottom: 50,
  },
  inputContainer: {
    marginBottom: 30,
  },
  label: {
    fontSize: 12,
    fontWeight: '700',
    marginBottom: 10,
    textTransform: 'uppercase',
  },
  input: {
    height: 60,
    borderWidth: 0,
    borderRadius: 16,
    paddingHorizontal: 20,
    fontSize: 18,
    fontWeight: '700',
  },
  button: {
    height: 64,
    borderRadius: 32,
    justifyContent: 'center',
    alignItems: 'center',
    marginTop: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.15,
    shadowRadius: 6,
    elevation: 4,
  },
  buttonText: {
    fontSize: 18,
    fontWeight: '900',
    letterSpacing: 0.5,
  },
  footerSpacer: {
    flex: 1,
  },
  dark: {
    background: { backgroundColor: '#000000' },
    text: { color: '#FFFFFF' },
    textSecondary: { color: '#8E8E93' },
    input: { backgroundColor: '#1C1C1E', color: '#FFFFFF' },
  },
  light: {
    background: { backgroundColor: '#F2F2F7' },
    text: { color: '#000000' },
    textSecondary: { color: '#8E8E93' },
    input: { backgroundColor: '#FFFFFF', color: '#000000' },
  }
});

export default LoginScreen;
