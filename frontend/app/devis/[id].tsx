import React, { useEffect, useState, useCallback } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Alert, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter, useLocalSearchParams, useFocusEffect } from 'expo-router';
import { getDevis, getClient, envoyerDevis, accepterDevis, refuserDevis, transformerDevis, deleteDevis } from '../../src/services/api';
import { downloadAndSharePdf } from '../../src/services/pdfDownload';
import { Devis, Client } from '../../src/types';
import { StatusBadge } from '../../src/components/StatusBadge';

const formatCurrency = (amount: number) => {
  return new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' }).format(amount);
};

const formatDate = (dateStr: string) => {
  return new Date(dateStr).toLocaleDateString('fr-FR', { day: '2-digit', month: 'long', year: 'numeric' });
};

export default function DevisDetailScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const [devis, setDevis] = useState<Devis | null>(null);
  const [client, setClient] = useState<Client | null>(null);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);

  const fetchData = async () => {
    if (!id) return;
    try {
      const devisData = await getDevis(id);
      setDevis(devisData);
      const clientData = await getClient(devisData.client_id);
      setClient(clientData);
    } catch (error) {
      Alert.alert('Erreur', 'Devis introuvable');
      router.back();
    } finally {
      setLoading(false);
    }
  };

  useFocusEffect(useCallback(() => { fetchData(); }, [id]));

  const getClientName = () => {
    if (!client) return 'Client inconnu';
    if (client.type_client === 'B2B' && client.raison_sociale) return client.raison_sociale;
    return `${client.prenom || ''} ${client.nom || ''}`.trim() || 'Client sans nom';
  };

  const handleAction = async (action: 'envoyer' | 'accepter' | 'refuser' | 'transformer') => {
    setActionLoading(true);
    try {
      switch (action) {
        case 'envoyer': await envoyerDevis(id!); break;
        case 'accepter': await accepterDevis(id!); break;
        case 'refuser': await refuserDevis(id!); break;
        case 'transformer':
          await transformerDevis(id!);
          Alert.alert('Succès', 'Le devis a été transformé en facture');
          break;
      }
      fetchData();
    } catch (error) {
      Alert.alert('Erreur', 'Action impossible');
    } finally {
      setActionLoading(false);
    }
  };

  const handleDelete = () => {
    Alert.alert('Supprimer le devis', 'Êtes-vous sûr ?', [
      { text: 'Annuler', style: 'cancel' },
      { text: 'Supprimer', style: 'destructive', onPress: async () => {
        try {
          await deleteDevis(id!);
          router.back();
        } catch (error: any) {
          Alert.alert('Erreur', error.response?.data?.detail || 'Impossible de supprimer');
        }
      }}
    ]);
  };

  if (loading) {
    return <SafeAreaView style={styles.container} edges={['bottom']}><View style={styles.loadingContainer}><ActivityIndicator size="large" color="#D97706" /></View></SafeAreaView>;
  }

  if (!devis) return null;

  return (
    <SafeAreaView style={styles.container} edges={['bottom']}>
      <ScrollView style={styles.scrollView} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {/* Header */}
        <View style={styles.headerCard}>
          <View style={styles.headerTop}>
            <View style={styles.devisIcon}><Ionicons name="document-text" size={28} color="#D97706" /></View>
            <StatusBadge status={devis.statut} type="devis" />
          </View>
          <Text style={styles.devisNumero}>{devis.numero}</Text>
          <Text style={styles.devisDate}>{formatDate(devis.date_devis)}</Text>
        </View>

        {/* Client */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Client</Text>
          <TouchableOpacity style={styles.clientCard} onPress={() => router.push(`/clients/${client?._id}`)}>
            <Ionicons name={client?.type_client === 'B2B' ? 'business' : 'person'} size={24} color="#2563EB" />
            <View style={styles.clientInfo}>
              <Text style={styles.clientName}>{getClientName()}</Text>
              {client?.email && <Text style={styles.clientEmail}>{client.email}</Text>}
            </View>
            <Ionicons name="chevron-forward" size={20} color="#CBD5E1" />
          </TouchableOpacity>
        </View>

        {/* Lignes */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Détail ({devis.lignes.length} ligne{devis.lignes.length > 1 ? 's' : ''})</Text>
          {devis.lignes.map((ligne, index) => (
            <View key={index} style={styles.ligneItem}>
              <View style={styles.ligneMain}>
                <Text style={styles.ligneDesc} numberOfLines={2}>{ligne.description || 'Article sans description'}</Text>
                <Text style={styles.ligneTTC}>{formatCurrency(ligne.total_ligne_ttc || 0)}</Text>
              </View>
              <Text style={styles.ligneDetails}>
                {ligne.quantite} x {formatCurrency(ligne.prix_unitaire_ht)} HT | TVA {ligne.taux_tva}%
              </Text>
            </View>
          ))}
        </View>

        {/* Totaux */}
        <View style={styles.totalsCard}>
          <View style={styles.totalRow}><Text style={styles.totalLabel}>Total HT</Text><Text style={styles.totalValue}>{formatCurrency(devis.total_ht)}</Text></View>
          <View style={styles.totalRow}><Text style={styles.totalLabel}>Total TVA</Text><Text style={styles.totalValue}>{formatCurrency(devis.total_tva)}</Text></View>
          <View style={[styles.totalRow, styles.totalTTCRow]}><Text style={styles.totalTTCLabel}>Total TTC</Text><Text style={styles.totalTTCValue}>{formatCurrency(devis.total_ttc)}</Text></View>
        </View>

        {/* Actions */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Actions</Text>
          <TouchableOpacity style={[styles.actionBtn, { backgroundColor: '#F3E8FF' }]} onPress={() => downloadAndSharePdf('devis', id!, devis.numero)}>
            <Ionicons name="document" size={20} color="#7C3AED" />
            <Text style={[styles.actionBtnTextWhite, { color: '#7C3AED' }]}>Télécharger PDF Factur-X</Text>
          </TouchableOpacity>
          {devis.statut === 'BROUILLON' && (
            <TouchableOpacity style={[styles.actionBtn, styles.primaryBtn]} onPress={() => handleAction('envoyer')} disabled={actionLoading}>
              <Ionicons name="send" size={20} color="#FFF" />
              <Text style={styles.actionBtnTextWhite}>Marquer comme envoyé</Text>
            </TouchableOpacity>
          )}
          {devis.statut === 'ENVOYE' && (
            <>
              <TouchableOpacity style={[styles.actionBtn, styles.successBtn]} onPress={() => handleAction('accepter')} disabled={actionLoading}>
                <Ionicons name="checkmark-circle" size={20} color="#FFF" />
                <Text style={styles.actionBtnTextWhite}>Accepté par le client</Text>
              </TouchableOpacity>
              <TouchableOpacity style={[styles.actionBtn, styles.dangerBtn]} onPress={() => handleAction('refuser')} disabled={actionLoading}>
                <Ionicons name="close-circle" size={20} color="#FFF" />
                <Text style={styles.actionBtnTextWhite}>Refusé par le client</Text>
              </TouchableOpacity>
            </>
          )}
          {devis.statut === 'ACCEPTE' && (
            <TouchableOpacity style={[styles.actionBtn, styles.transformBtn]} onPress={() => handleAction('transformer')} disabled={actionLoading}>
              <Ionicons name="swap-horizontal" size={20} color="#FFF" />
              <Text style={styles.actionBtnTextWhite}>Transformer en facture</Text>
            </TouchableOpacity>
          )}
          {devis.statut === 'BROUILLON' && (
            <TouchableOpacity style={[styles.actionBtn, styles.deleteBtn]} onPress={handleDelete}>
              <Ionicons name="trash-outline" size={20} color="#DC2626" />
              <Text style={styles.deleteText}>Supprimer le devis</Text>
            </TouchableOpacity>
          )}
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F8FAFC' },
  loadingContainer: { flex: 1, justifyContent: 'center', alignItems: 'center' },
  scrollView: { flex: 1 },
  content: { padding: 16, paddingBottom: 32 },
  headerCard: { backgroundColor: '#FFF', borderRadius: 16, padding: 20, marginBottom: 16, alignItems: 'center', shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.1, shadowRadius: 4, elevation: 3 },
  headerTop: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', width: '100%', marginBottom: 16 },
  devisIcon: { width: 56, height: 56, borderRadius: 14, backgroundColor: '#FEF3C7', justifyContent: 'center', alignItems: 'center' },
  devisNumero: { fontSize: 24, fontWeight: '700', color: '#1E293B', marginBottom: 4 },
  devisDate: { fontSize: 14, color: '#64748B' },
  section: { marginBottom: 20 },
  sectionTitle: { fontSize: 16, fontWeight: '700', color: '#1E293B', marginBottom: 12 },
  clientCard: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#FFF', padding: 16, borderRadius: 12, gap: 12 },
  clientInfo: { flex: 1 },
  clientName: { fontSize: 16, fontWeight: '600', color: '#1E293B' },
  clientEmail: { fontSize: 13, color: '#64748B', marginTop: 2 },
  ligneItem: { backgroundColor: '#FFF', padding: 14, borderRadius: 10, marginBottom: 8 },
  ligneMain: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: 6 },
  ligneDesc: { flex: 1, fontSize: 15, fontWeight: '500', color: '#1E293B', marginRight: 12 },
  ligneTTC: { fontSize: 15, fontWeight: '700', color: '#1E293B' },
  ligneDetails: { fontSize: 12, color: '#64748B' },
  totalsCard: { backgroundColor: '#FFF', borderRadius: 12, padding: 16, marginBottom: 20 },
  totalRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 8 },
  totalLabel: { fontSize: 15, color: '#64748B' },
  totalValue: { fontSize: 15, fontWeight: '600', color: '#1E293B' },
  totalTTCRow: { borderTopWidth: 1, borderTopColor: '#E2E8F0', marginTop: 8, paddingTop: 12 },
  totalTTCLabel: { fontSize: 17, fontWeight: '700', color: '#1E293B' },
  totalTTCValue: { fontSize: 22, fontWeight: '700', color: '#D97706' },
  actionBtn: { flexDirection: 'row', alignItems: 'center', padding: 16, borderRadius: 12, marginBottom: 8, gap: 12, justifyContent: 'center' },
  primaryBtn: { backgroundColor: '#2563EB' },
  successBtn: { backgroundColor: '#16A34A' },
  dangerBtn: { backgroundColor: '#DC2626' },
  transformBtn: { backgroundColor: '#7C3AED' },
  deleteBtn: { backgroundColor: '#FFF5F5', borderWidth: 1, borderColor: '#FEE2E2' },
  actionBtnTextWhite: { fontSize: 15, fontWeight: '600', color: '#FFF' },
  deleteText: { fontSize: 15, fontWeight: '600', color: '#DC2626' },
});
