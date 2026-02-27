import React, { useState, useEffect } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Image, Linking, Platform, Share, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';

const API_URL = process.env.EXPO_PUBLIC_BACKEND_URL;
const EXPO_PROJECT_URL = 'exp://devis-track.ngrok.io';
const APP_STORE_URL = 'https://apps.apple.com/app/facturium/id000000000';
const PLAY_STORE_URL = 'https://play.google.com/store/apps/details?id=com.facturium.app';

export default function DownloadScreen() {
  const router = useRouter();
  const [qrCodeUrl, setQrCodeUrl] = useState('');

  useEffect(() => {
    // Générer le QR code via une API gratuite
    const encodedUrl = encodeURIComponent(EXPO_PROJECT_URL);
    setQrCodeUrl(`https://api.qrserver.com/v1/create-qr-code/?size=250x250&data=${encodedUrl}&bgcolor=ffffff&color=2563EB`);
  }, []);

  const handleShare = async () => {
    try {
      await Share.share({
        message: `Téléchargez FACTURIUM - L'application de facturation française!\n\niOS: ${APP_STORE_URL}\nAndroid: ${PLAY_STORE_URL}\n\nOu testez avec Expo Go: ${EXPO_PROJECT_URL}`,
        title: 'FACTURIUM - Application de facturation',
      });
    } catch (error) {
      console.error('Erreur partage:', error);
    }
  };

  const openExpoGo = () => {
    const storeUrl = Platform.OS === 'ios' 
      ? 'https://apps.apple.com/app/expo-go/id982107779'
      : 'https://play.google.com/store/apps/details?id=host.exp.exponent';
    Linking.openURL(storeUrl);
  };

  return (
    <SafeAreaView style={styles.container} edges={['bottom']}>
      <ScrollView style={styles.scrollView} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {/* Header */}
        <View style={styles.header}>
          <View style={styles.logoContainer}>
            <Ionicons name="receipt" size={48} color="#2563EB" />
          </View>
          <Text style={styles.title}>FACTURIUM</Text>
          <Text style={styles.version}>Version 2.0.0</Text>
          <Text style={styles.subtitle}>Application de facturation française</Text>
        </View>

        {/* QR Code Section */}
        <View style={styles.qrSection}>
          <Text style={styles.sectionTitle}>Scanner avec Expo Go</Text>
          <Text style={styles.sectionDesc}>
            Téléchargez Expo Go sur votre téléphone, puis scannez ce QR code pour ouvrir l'application.
          </Text>
          <View style={styles.qrContainer}>
            {qrCodeUrl ? (
              <Image source={{ uri: qrCodeUrl }} style={styles.qrCode} resizeMode="contain" />
            ) : (
              <View style={styles.qrPlaceholder}>
                <Ionicons name="qr-code" size={100} color="#CBD5E1" />
              </View>
            )}
          </View>
          <TouchableOpacity style={styles.expoGoBtn} onPress={openExpoGo}>
            <Ionicons name="download-outline" size={20} color="#2563EB" />
            <Text style={styles.expoGoBtnText}>Télécharger Expo Go</Text>
          </TouchableOpacity>
        </View>

        {/* Store Downloads */}
        <View style={styles.storeSection}>
          <Text style={styles.sectionTitle}>Télécharger l'application</Text>
          
          {/* iOS */}
          <TouchableOpacity style={styles.storeBtn} onPress={() => Linking.openURL(APP_STORE_URL)}>
            <View style={styles.storeIconContainer}>
              <Ionicons name="logo-apple" size={32} color="#000" />
            </View>
            <View style={styles.storeInfo}>
              <Text style={styles.storeLabel}>Disponible sur</Text>
              <Text style={styles.storeName}>App Store</Text>
            </View>
            <Ionicons name="chevron-forward" size={24} color="#CBD5E1" />
          </TouchableOpacity>

          {/* Android */}
          <TouchableOpacity style={styles.storeBtn} onPress={() => Linking.openURL(PLAY_STORE_URL)}>
            <View style={[styles.storeIconContainer, { backgroundColor: '#E8F5E9' }]}>
              <Ionicons name="logo-google-playstore" size={28} color="#4CAF50" />
            </View>
            <View style={styles.storeInfo}>
              <Text style={styles.storeLabel}>Disponible sur</Text>
              <Text style={styles.storeName}>Google Play</Text>
            </View>
            <Ionicons name="chevron-forward" size={24} color="#CBD5E1" />
          </TouchableOpacity>
        </View>

        {/* Features */}
        <View style={styles.featuresSection}>
          <Text style={styles.sectionTitle}>Fonctionnalités</Text>
          <FeatureItem icon="people" text="Gestion clients B2B & B2C" />
          <FeatureItem icon="cube" text="Catalogue articles et services" />
          <FeatureItem icon="document-text" text="Création de devis professionnels" />
          <FeatureItem icon="receipt" text="Factures conformes Factur-X" />
          <FeatureItem icon="card" text="Suivi des paiements" />
          <FeatureItem icon="download" text="Export FEC et CSV" />
          <FeatureItem icon="cloud-upload" text="e-Reporting PPF" />
          <FeatureItem icon="shield-checkmark" text="Conforme législation française" />
        </View>

        {/* Logo Download Section */}
        <View style={styles.logoSection}>
          <Text style={styles.sectionTitle}>Logo FACTURIUM</Text>
          <Text style={styles.sectionDesc}>Téléchargez le logo officiel en haute résolution.</Text>
          <View style={styles.logoPreviewContainer}>
            <Image 
              source={{ uri: `${API_URL}/api/logo/png?size=256` }} 
              style={styles.logoPreview} 
              resizeMode="contain"
            />
          </View>
          <View style={styles.logoButtons}>
            <TouchableOpacity style={styles.logoDlBtn} onPress={() => {
              const url = `${API_URL}/api/logo/png?size=512&download=true`;
              if (Platform.OS === 'web' && typeof window !== 'undefined') {
                const a = document.createElement('a');
                a.href = url;
                a.download = 'facturium_logo_512x512.png';
                a.click();
              } else {
                Linking.openURL(url);
              }
            }}>
              <Ionicons name="image-outline" size={18} color="#FFF" />
              <Text style={styles.logoDlBtnText}>512 x 512</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.logoDlBtn} onPress={() => {
              const url = `${API_URL}/api/logo/png?size=1024&download=true`;
              if (Platform.OS === 'web' && typeof window !== 'undefined') {
                const a = document.createElement('a');
                a.href = url;
                a.download = 'facturium_logo_1024x1024.png';
                a.click();
              } else {
                Linking.openURL(url);
              }
            }}>
              <Ionicons name="image-outline" size={18} color="#FFF" />
              <Text style={styles.logoDlBtnText}>1024 x 1024</Text>
            </TouchableOpacity>
            <TouchableOpacity style={[styles.logoDlBtn, styles.logoDlBtnHD]} onPress={() => {
              const url = `${API_URL}/api/logo/png?size=2048&download=true`;
              if (Platform.OS === 'web' && typeof window !== 'undefined') {
                const a = document.createElement('a');
                a.href = url;
                a.download = 'facturium_logo_2048x2048.png';
                a.click();
              } else {
                Linking.openURL(url);
              }
            }}>
              <Ionicons name="sparkles" size={18} color="#FFF" />
              <Text style={styles.logoDlBtnText}>2048 x 2048 HD</Text>
            </TouchableOpacity>
          </View>
        </View>

        {/* Share Button */}
        <TouchableOpacity style={styles.shareBtn} onPress={handleShare}>
          <Ionicons name="share-social" size={22} color="#FFF" />
          <Text style={styles.shareBtnText}>Partager l'application</Text>
        </TouchableOpacity>

        {/* Info */}
        <View style={styles.infoCard}>
          <Ionicons name="information-circle" size={20} color="#2563EB" />
          <Text style={styles.infoText}>
            L'application est actuellement en version bêta. Utilisez Expo Go pour tester toutes les fonctionnalités. 
            Les versions App Store et Play Store seront bientôt disponibles.
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const FeatureItem = ({ icon, text }: { icon: any; text: string }) => (
  <View style={styles.featureItem}>
    <View style={styles.featureIcon}>
      <Ionicons name={icon} size={20} color="#2563EB" />
    </View>
    <Text style={styles.featureText}>{text}</Text>
  </View>
);

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F8FAFC' },
  scrollView: { flex: 1 },
  content: { padding: 16, paddingBottom: 32 },
  header: { alignItems: 'center', marginBottom: 24 },
  logoContainer: { width: 80, height: 80, borderRadius: 20, backgroundColor: '#EFF6FF', justifyContent: 'center', alignItems: 'center', marginBottom: 12 },
  title: { fontSize: 28, fontWeight: '800', color: '#2563EB', letterSpacing: 2 },
  version: { fontSize: 12, color: '#64748B', marginTop: 4 },
  subtitle: { fontSize: 14, color: '#64748B', marginTop: 8 },
  qrSection: { backgroundColor: '#FFF', borderRadius: 16, padding: 20, marginBottom: 16, alignItems: 'center' },
  sectionTitle: { fontSize: 18, fontWeight: '700', color: '#1E293B', marginBottom: 8, alignSelf: 'flex-start' },
  sectionDesc: { fontSize: 13, color: '#64748B', textAlign: 'center', marginBottom: 16, lineHeight: 18 },
  qrContainer: { backgroundColor: '#FFF', borderRadius: 16, padding: 16, shadowColor: '#000', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.1, shadowRadius: 12, elevation: 5, marginBottom: 16 },
  qrCode: { width: 200, height: 200 },
  qrPlaceholder: { width: 200, height: 200, justifyContent: 'center', alignItems: 'center', backgroundColor: '#F8FAFC', borderRadius: 12 },
  expoGoBtn: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#EFF6FF', paddingHorizontal: 20, paddingVertical: 12, borderRadius: 12, gap: 8 },
  expoGoBtnText: { fontSize: 14, fontWeight: '600', color: '#2563EB' },
  storeSection: { marginBottom: 16 },
  storeBtn: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#FFF', padding: 16, borderRadius: 12, marginBottom: 10, shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.05, shadowRadius: 4, elevation: 2 },
  storeIconContainer: { width: 56, height: 56, borderRadius: 12, backgroundColor: '#F1F5F9', justifyContent: 'center', alignItems: 'center', marginRight: 16 },
  storeInfo: { flex: 1 },
  storeLabel: { fontSize: 12, color: '#64748B' },
  storeName: { fontSize: 18, fontWeight: '700', color: '#1E293B' },
  featuresSection: { backgroundColor: '#FFF', borderRadius: 16, padding: 16, marginBottom: 16 },
  featureItem: { flexDirection: 'row', alignItems: 'center', paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: '#F1F5F9' },
  featureIcon: { width: 36, height: 36, borderRadius: 10, backgroundColor: '#EFF6FF', justifyContent: 'center', alignItems: 'center', marginRight: 12 },
  featureText: { fontSize: 14, color: '#1E293B', flex: 1 },
  logoSection: { backgroundColor: '#FFF', borderRadius: 16, padding: 20, marginBottom: 16, alignItems: 'center' },
  logoPreviewContainer: { backgroundColor: '#F1F5F9', borderRadius: 16, padding: 16, marginBottom: 16, shadowColor: '#000', shadowOffset: { width: 0, height: 4 }, shadowOpacity: 0.1, shadowRadius: 12, elevation: 5 },
  logoPreview: { width: 160, height: 160 },
  logoButtons: { width: '100%', gap: 8 },
  logoDlBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', backgroundColor: '#2563EB', paddingVertical: 12, paddingHorizontal: 20, borderRadius: 10, gap: 8 },
  logoDlBtnHD: { backgroundColor: '#7C3AED' },
  logoDlBtnText: { fontSize: 14, fontWeight: '600', color: '#FFF' },
  shareBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', backgroundColor: '#2563EB', padding: 16, borderRadius: 12, marginBottom: 16, gap: 10 },
  shareBtnText: { fontSize: 16, fontWeight: '700', color: '#FFF' },
  infoCard: { flexDirection: 'row', backgroundColor: '#EFF6FF', borderRadius: 12, padding: 14, gap: 10, alignItems: 'flex-start' },
  infoText: { flex: 1, fontSize: 12, color: '#1E40AF', lineHeight: 18 },
});
