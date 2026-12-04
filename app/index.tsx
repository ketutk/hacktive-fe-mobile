import React from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { COLORS } from '../src/theme/colors';

export default function SplashScreen() {
  return (
    <View style={styles.container}>
      <Text style={styles.brand}>wondr SubSync Lite</Text>
      <Text style={styles.sub}>Smart Recurring & Subscription Hub</Text>
      <ActivityIndicator color="#FFFFFF" size="large" style={styles.spinner} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.primary,
    alignItems: 'center',
    justifyContent: 'center',
    padding: 24,
  },
  brand: {
    fontSize: 28,
    fontWeight: '800',
    color: '#FFFFFF',
  },
  sub: {
    fontSize: 14,
    color: '#CFE8EB',
    marginTop: 6,
  },
  spinner: {
    marginTop: 28,
  },
});
