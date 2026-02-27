import React, { useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, TextInput, Alert, Linking, Platform } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { getExportFecUrl, getExportCsvUrl } from '../src/services/api';

export default function ExportScreen() {
  const router = useRouter();
  const today = new Date();
  const firstDayOfYear = new Date(today.getFullYear(), 0, 1);
  
  const [dateDebut, setDateDebut] = useState(formatDateForInput(firstDayOfYear));
  const [dateFin, setDateFin] = useState(formatDateForInput(today));

  function formatDateForInput(date: Date): string {
    return date.toISOString().split('T')[0].replace(/-/g, '');
  }

  function formatDateDisplay(yyyymmdd: string): string {
    if (yyyymmdd.length !== 8) return yyyymmdd;
    return `${yyyymmdd.slice(6, 8)}/${yyyymmdd.slice(4, 6)}/${yyyymmdd.slice(0, 4)}`;
  }

  const handleExportFec = () => {
    if (dateDebut.length !== 8 || dateFin.length !== 8) {
      Alert.alert('Erreur', 'Format de date invalide (AAAAMMJJ)');
      return;
    }
    const url = getExportFecUrl(dateDebut, dateFin);
    Linking.openURL(url);
  };

  const handleExportCsv = (type: string) => {
    const url = getExportCsvUrl(type, dateDebut, dateFin);
    Linking.openURL(url);
  };

  return (
    <SafeAreaView style={styles.container} edges={['bottom']}>
      <ScrollView style={styles.scrollView} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {/* Header */}
        <View style={styles.header}>
          <Ionicons name="download" size={48} color="#16A34A" />
          <Text style={styles.title}>Export Comptable</Text>
          <Text style={styles.subtitle}>G\u00e9n\u00e9rez vos fichiers pour la comptabilit\u00e9</Text>
        </View>

        {/* P\u00e9riode */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>P\u00e9riode d'export</Text>
          <View style={styles.dateRow}>
            <View style={styles.dateField}>
              <Text style={styles.label}>Du (AAAAMMJJ)</Text>
              <TextInput
                style={styles.dateInput}
                value={dateDebut}
                onChangeText={setDateDebut}
                placeholder="20260101"
                placeholderTextColor="#94A3B8"
                keyboardType="numeric"
                maxLength={8}
              />
              <Text style={styles.datePreview}>{formatDateDisplay(dateDebut)}</Text>
            </View>
            <View style={styles.dateField}>
              <Text style={styles.label}>Au (AAAAMMJJ)</Text>
              <TextInput
                style={styles.dateInput}
                value={dateFin}
                onChangeText={setDateFin}
                placeholder="20261231"
                placeholderTextColor="#94A3B8"
                keyboardType="numeric"
                maxLength={8}
              />
              <Text style={styles.datePreview}>{formatDateDisplay(dateFin)}</Text>
            </View>
          </View>
        </View>

        {/* FEC Export */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Export FEC</Text>
          <Text style={styles.sectionDesc}>
            Le Fichier des \u00c9critures Comptables (FEC) est obligatoire pour l'administration fiscale fran\u00e7aise.
          </Text>
          <TouchableOpacity style={styles.exportBtn} onPress={handleExportFec}>
            <View style={styles.exportIcon}>
              <Ionicons name="document-text" size={24} color="#7C3AED" />
            </View>
            <View style={styles.exportInfo}>
              <Text style={styles.exportTitle}>T\u00e9l\u00e9charger le FEC</Text>
              <Text style={styles.exportSubtitle}>Format .txt conforme aux normes DGFIP</Text>
            </View>
            <Ionicons name="download-outline" size={24} color="#7C3AED" />
          </TouchableOpacity>
        </View>

        {/* CSV Exports */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Exports CSV</Text>
          <Text style={styles.sectionDesc}>
            Fichiers CSV compatibles Excel et logiciels comptables.
          </Text>
          
          <TouchableOpacity style={styles.exportBtn} onPress={() => handleExportCsv('factures')}>
            <View style={[styles.exportIcon, { backgroundColor: '#DBEAFE' }]}>
              <Ionicons name="receipt" size={24} color="#2563EB" />
            </View>
            <View style={styles.exportInfo}>
              <Text style={styles.exportTitle}>Export Factures</Text>
              <Text style={styles.exportSubtitle}>Toutes les factures de la p\u00e9riode</Text>
            </View>
            <Ionicons name="download-outline" size={24} color="#2563EB" />
          </TouchableOpacity>

          <TouchableOpacity style={styles.exportBtn} onPress={() => handleExportCsv('clients')}>
            <View style={[styles.exportIcon, { backgroundColor: '#D1FAE5' }]}>
              <Ionicons name="people" size={24} color="#16A34A" />
            </View>
            <View style={styles.exportInfo}>
              <Text style={styles.exportTitle}>Export Clients</Text>
              <Text style={styles.exportSubtitle}>Liste compl\u00e8te des clients</Text>
            </View>
            <Ionicons name="download-outline" size={24} color="#16A34A" />
          </TouchableOpacity>

          <TouchableOpacity style={styles.exportBtn} onPress={() => handleExportCsv('articles')}>
            <View style={[styles.exportIcon, { backgroundColor: '#FEF3C7' }]}>
              <Ionicons name="cube" size={24} color="#D97706" />
            </View>
            <View style={styles.exportInfo}>
              <Text style={styles.exportTitle}>Export Articles</Text>
              <Text style={styles.exportSubtitle}>Catalogue produits et services</Text>
            </View>
            <Ionicons name="download-outline" size={24} color="#D97706" />
          </TouchableOpacity>
        </View>

        {/* Info */}
        <View style={styles.infoCard}>
          <Ionicons name="information-circle" size={20} color="#2563EB" />
          <Text style={styles.infoText}>
            Les exports sont g\u00e9n\u00e9r\u00e9s en temps r\u00e9el. Le FEC respecte le format impos\u00e9 par l'article A47 A-1 du Livre des proc\u00e9dures fiscales.
          </Text>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F8FAFC' },
  scrollView: { flex: 1 },
  content: { padding: 16, paddingBottom: 32 },
  header: { alignItems: 'center', paddingVertical: 24 },
  title: { fontSize: 24, fontWeight: '700', color: '#1E293B', marginTop: 12 },
  subtitle: { fontSize: 14, color: '#64748B', marginTop: 4 },
  section: { backgroundColor: '#FFF', borderRadius: 16, padding: 16, marginBottom: 16 },
  sectionTitle: { fontSize: 16, fontWeight: '700', color: '#1E293B', marginBottom: 8 },
  sectionDesc: { fontSize: 13, color: '#64748B', marginBottom: 16, lineHeight: 18 },
  dateRow: { flexDirection: 'row', gap: 12 },
  dateField: { flex: 1 },
  label: { fontSize: 12, fontWeight: '600', color: '#475569', marginBottom: 6 },
  dateInput: { backgroundColor: '#F8FAFC', borderRadius: 10, padding: 12, fontSize: 16, color: '#1E293B', borderWidth: 1, borderColor: '#E2E8F0', textAlign: 'center', fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace' },
  datePreview: { fontSize: 11, color: '#64748B', textAlign: 'center', marginTop: 4 },
  exportBtn: { flexDirection: 'row', alignItems: 'center', paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: '#F1F5F9', gap: 12 },
  exportIcon: { width: 48, height: 48, borderRadius: 12, backgroundColor: '#F3E8FF', justifyContent: 'center', alignItems: 'center' },
  exportInfo: { flex: 1 },
  exportTitle: { fontSize: 15, fontWeight: '600', color: '#1E293B' },
  exportSubtitle: { fontSize: 12, color: '#64748B', marginTop: 2 },
  infoCard: { flexDirection: 'row', backgroundColor: '#EFF6FF', borderRadius: 12, padding: 14, gap: 10, alignItems: 'flex-start' },
  infoText: { flex: 1, fontSize: 12, color: '#1E40AF', lineHeight: 18 },
});
