import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import React from 'react';

export default function RootLayout() {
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
        <Stack.Screen name="clients/[id]" options={{ title: 'Détail Client', presentation: 'card' }} />
        <Stack.Screen name="clients/new" options={{ title: 'Nouveau Client', presentation: 'modal' }} />
        <Stack.Screen name="articles/[id]" options={{ title: 'Détail Article', presentation: 'card' }} />
        <Stack.Screen name="articles/new" options={{ title: 'Nouvel Article', presentation: 'modal' }} />
        <Stack.Screen name="devis/[id]" options={{ title: 'Détail Devis', presentation: 'card' }} />
        <Stack.Screen name="devis/new" options={{ title: 'Nouveau Devis', presentation: 'modal' }} />
        <Stack.Screen name="factures/[id]" options={{ title: 'Détail Facture', presentation: 'card' }} />
        <Stack.Screen name="factures/new" options={{ title: 'Nouvelle Facture', presentation: 'modal' }} />
      </Stack>
    </>
  );
}
