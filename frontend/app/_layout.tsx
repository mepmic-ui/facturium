import { Stack, useRouter, useSegments } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import React, { useEffect } from 'react';
import { AuthProvider, useAuth } from '../src/context/AuthContext';
import { View, ActivityIndicator, StyleSheet } from 'react-native';

function RootLayoutNav() {
  const { user, loading } = useAuth();
  const segments = useSegments();
  const router = useRouter();

  useEffect(() => {
    if (loading) return;

    const inAuthGroup = segments[0] === 'login' || segments[0] === 'register' || segments[0] === 'auth';

    // Skip auth check for OAuth callback
    if (typeof window !== 'undefined' && window.location.hash?.includes('session_id=')) {
      return;
    }

    // Don't force login for now - app works without auth too
    // if (!user && !inAuthGroup) {
    //   router.replace('/login');
    // } else if (user && inAuthGroup) {
    //   router.replace('/(tabs)');
    // }
  }, [user, loading, segments]);

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#2563EB" />
      </View>
    );
  }

  return (
    <>
      <StatusBar style="dark" />
      <Stack
        screenOptions={{
          headerStyle: {
            backgroundColor: '#2563EB',
          },
          headerTintColor: '#FFF',
          headerTitleStyle: {
            fontWeight: '700',
          },
          contentStyle: {
            backgroundColor: '#F8FAFC',
          },
        }}
      >
        <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
        <Stack.Screen name="login" options={{ headerShown: false, presentation: 'modal' }} />
        <Stack.Screen name="register" options={{ headerShown: false, presentation: 'modal' }} />
        <Stack.Screen name="auth/callback" options={{ headerShown: false }} />
        <Stack.Screen name="clients/[id]" options={{ title: 'Détail Client', presentation: 'card' }} />
        <Stack.Screen name="clients/new" options={{ title: 'Nouveau Client', presentation: 'modal' }} />
        <Stack.Screen name="articles/[id]" options={{ title: 'Détail Article', presentation: 'card' }} />
        <Stack.Screen name="articles/new" options={{ title: 'Nouvel Article', presentation: 'modal' }} />
        <Stack.Screen name="devis/[id]" options={{ title: 'Détail Devis', presentation: 'card' }} />
        <Stack.Screen name="devis/new" options={{ title: 'Nouveau Devis', presentation: 'modal' }} />
        <Stack.Screen name="factures/[id]" options={{ title: 'Détail Facture', presentation: 'card' }} />
        <Stack.Screen name="factures/new" options={{ title: 'Nouvelle Facture', presentation: 'modal' }} />
        <Stack.Screen name="profil" options={{ title: 'Mon Profil', presentation: 'card' }} />
        <Stack.Screen name="export" options={{ title: 'Export Comptable', presentation: 'modal' }} />
        <Stack.Screen name="download" options={{ title: 'Télécharger', presentation: 'modal' }} />
      </Stack>
    </>
  );
}

export default function RootLayout() {
  return (
    <AuthProvider>
      <RootLayoutNav />
    </AuthProvider>
  );
}

const styles = StyleSheet.create({
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    backgroundColor: '#F8FAFC',
  },
});
