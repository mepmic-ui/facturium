import React, { useEffect, useState, useCallback } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Alert, ActivityIndicator, TextInput, Modal, Linking } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter, useLocalSearchParams, useFocusEffect } from 'expo-router';
import { getFacture, getClient, emettreFacture, annulerFacture, createPaiement, getPaiements, envoyerEReporting, downloadFacturePdf } from '../../src/services/api';
import { Facture, Client, Paiement } from '../../src/types';
import { StatusBadge } from '../../src/components/StatusBadge';

const formatCurrency = (amount: number) => {
  return new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' }).format(amount);
};

const formatDate = (dateStr: string) => {
  return new Date(dateStr).toLocaleDateString('fr-FR', { day: '2-digit', month: 'long', year: 'numeric' });
};

export default function FactureDetailScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const [facture, setFacture] = useState<Facture | null>(null);
  const [client, setClient] = useState<Client | null>(null);
  const [paiements, setPaiements] = useState<Paiement[]>([]);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [showPaiementModal, setShowPaiementModal] = useState(false);
  const [paiementMontant, setPaiementMontant] = useState('');
  const [paiementMode, setPaiementMode] = useState('Virement');

  const fetchData = async () => {
    if (!id) return;
    try {
      const factureData = await getFacture(id);
      setFacture(factureData);
      const clientData = await getClient(factureData.client_id);
      setClient(clientData);
      const paiementsData = await getPaiements(id);
      setPaiements(paiementsData);
    } catch (error) {
      Alert.alert('Erreur', 'Facture introuvable');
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

  const totalPaye = paiements.reduce((sum, p) => sum + p.montant, 0);
  const resteAPayer = (facture?.total_ttc || 0) - totalPaye;

  const handleEmettre = async () => {
    setActionLoading(true);
    try {
      await emettreFacture(id!);
      fetchData();
    } catch (error) {
      Alert.alert('Erreur', 'Impossible d\'\u00e9mettre la facture');
    } finally {
      setActionLoading(false);
    }
  };

  const handleAnnuler = () => {
    Alert.alert('Annuler la facture', '\u00cates-vous s\u00fbr ?', [
      { text: 'Non', style: 'cancel' },
      { text: 'Oui, annuler', style: 'destructive', onPress: async () => {
        setActionLoading(true);
        try { await annulerFacture(id!); fetchData(); }
        catch { Alert.alert('Erreur', 'Impossible d\'annuler'); }
        finally { setActionLoading(false); }
      }}
    ]);
  };

  const handleAddPaiement = async () => {
    const montant = parseFloat(paiementMontant);
    if (!montant || montant <= 0) { Alert.alert('Erreur', 'Montant invalide'); return; }
    
    setActionLoading(true);
    try {
      await createPaiement({
        facture_id: id!,
        date_paiement: new Date().toISOString().split('T')[0],
        montant,
        mode_paiement: paiementMode,
      });
      setShowPaiementModal(false);
      setPaiementMontant('');
      fetchData();
    } catch (error) {
      Alert.alert('Erreur', 'Impossible d\'enregistrer le paiement');
    } finally {
      setActionLoading(false);
    }
  };

  const handleEReporting = async () => {
    setActionLoading(true);
    try {
      await envoyerEReporting(id!);
      Alert.alert('Succ\u00e8s', 'e-Reporting envoy\u00e9 (MOCK)');
      fetchData();
    } catch (error) {
      Alert.alert('Erreur', 'Impossible d\'envoyer l\'e-reporting');
    } finally {
      setActionLoading(false);
    }
  };

  if (loading) {
    return <SafeAreaView style={styles.container} edges={['bottom']}><View style={styles.loadingContainer}><ActivityIndicator size="large" color="#2563EB" /></View></SafeAreaView>;
  }

  if (!facture) return null;

  const modesPaiement = ['Virement', 'CB', 'Ch\u00e8que', 'Esp\u00e8ces'];

  return (
    <SafeAreaView style={styles.container} edges={['bottom']}>
      <ScrollView style={styles.scrollView} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {/* Header */}
        <View style={styles.headerCard}>
          <View style={styles.headerTop}>
            <View style={[styles.factureIcon, { backgroundColor: facture.statut === 'PAYEE' ? '#D1FAE5' : facture.statut === 'ANNULEE' ? '#FEE2E2' : '#DBEAFE' }]}>
              <Ionicons name="receipt" size={28} color={facture.statut === 'PAYEE' ? '#059669' : facture.statut === 'ANNULEE' ? '#DC2626' : '#2563EB'} />
            </View>
            <StatusBadge status={facture.statut} type="facture" />
          </View>
          <Text style={styles.factureNumero}>{facture.numero}</Text>
          <Text style={styles.factureDate}>{formatDate(facture.date_facture)}</Text>
          <View style={styles.typeTransactionBadge}>
            <Text style={styles.typeTransactionText}>{facture.type_transaction}</Text>
          </View>
        </View>

        {/* Client */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Client</Text>
          <TouchableOpacity style={styles.clientCard} onPress={() => router.push(`/clients/${client?._id}`)}>
            <Ionicons name={client?.type_client === 'B2B' ? 'business' : 'person'} size={24} color="#2563EB" />
            <View style={styles.clientInfo}><Text style={styles.clientName}>{getClientName()}</Text>{client?.email && <Text style={styles.clientEmail}>{client.email}</Text>}</View>
            <Ionicons name="chevron-forward" size={20} color="#CBD5E1" />
          </TouchableOpacity>
        </View>

        {/* Lignes */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>D\u00e9tail ({facture.lignes.length} ligne{facture.lignes.length > 1 ? 's' : ''})</Text>
          {facture.lignes.map((ligne, index) => (
            <View key={index} style={styles.ligneItem}>
              <View style={styles.ligneMain}>
                <Text style={styles.ligneDesc} numberOfLines={2}>{ligne.description || 'Article sans description'}</Text>
                <Text style={styles.ligneTTC}>{formatCurrency(ligne.total_ligne_ttc || 0)}</Text>
              </View>
              <Text style={styles.ligneDetails}>{ligne.quantite} x {formatCurrency(ligne.prix_unitaire_ht)} HT | TVA {ligne.taux_tva}%</Text>
            </View>
          ))}
        </View>

        {/* Totaux */}
        <View style={styles.totalsCard}>
          <View style={styles.totalRow}><Text style={styles.totalLabel}>Total HT</Text><Text style={styles.totalValue}>{formatCurrency(facture.total_ht)}</Text></View>
          <View style={styles.totalRow}><Text style={styles.totalLabel}>Total TVA</Text><Text style={styles.totalValue}>{formatCurrency(facture.total_tva)}</Text></View>
          <View style={[styles.totalRow, styles.totalTTCRow]}><Text style={styles.totalTTCLabel}>Total TTC</Text><Text style={styles.totalTTCValue}>{formatCurrency(facture.total_ttc)}</Text></View>
        </View>

        {/* Paiements */}
        {facture.statut !== 'BROUILLON' && facture.statut !== 'ANNULEE' && (
          <View style={styles.section}>
            <View style={styles.paiementHeader}>
              <Text style={styles.sectionTitle}>Paiements</Text>
              {resteAPayer > 0 && (
                <TouchableOpacity style={styles.addPaiementBtn} onPress={() => setShowPaiementModal(true)}>
                  <Ionicons name="add" size={18} color="#16A34A" /><Text style={styles.addPaiementText}>Ajouter</Text>
                </TouchableOpacity>
              )}
            </View>
            {paiements.length === 0 ? (
              <View style={styles.noPaiement}><Text style={styles.noPaiementText}>Aucun paiement enregistr\u00e9</Text></View>
            ) : (
              paiements.map((p, i) => (
                <View key={i} style={styles.paiementItem}>
                  <Ionicons name="checkmark-circle" size={20} color="#16A34A" />
                  <View style={styles.paiementInfo}>
                    <Text style={styles.paiementDate}>{formatDate(p.date_paiement)}</Text>
                    <Text style={styles.paiementMode}>{p.mode_paiement || 'Mode inconnu'}</Text>
                  </View>
                  <Text style={styles.paiementMontant}>{formatCurrency(p.montant)}</Text>
                </View>
              ))
            )}
            <View style={styles.soldeCard}>
              <View style={styles.soldeRow}><Text style={styles.soldeLabel}>Total pay\u00e9</Text><Text style={styles.soldePaye}>{formatCurrency(totalPaye)}</Text></View>
              <View style={styles.soldeRow}><Text style={styles.soldeLabel}>Reste \u00e0 payer</Text><Text style={[styles.soldeReste, resteAPayer <= 0 && { color: '#16A34A' }]}>{formatCurrency(Math.max(0, resteAPayer))}</Text></View>
            </View>
          </View>
        )}

        {/* e-Reporting */}
        {facture.statut === 'EMISE' && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>e-Reporting</Text>
            <View style={styles.eReportingCard}>
              <Text style={styles.eReportingStatus}>Statut: {facture.statut_e_reporting}</Text>
              {facture.statut_e_reporting === 'A_FAIRE' && (
                <TouchableOpacity style={styles.eReportingBtn} onPress={handleEReporting} disabled={actionLoading}>
                  <Ionicons name="cloud-upload" size={18} color="#FFF" /><Text style={styles.eReportingBtnText}>Envoyer (MOCK)</Text>
                </TouchableOpacity>
              )}
            </View>
          </View>
        )}

        {/* Actions */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Actions</Text>
          <TouchableOpacity style={[styles.actionBtn, { backgroundColor: '#F3E8FF' }]} onPress={() => Linking.openURL(downloadFacturePdf(id!))}>
            <Ionicons name="document" size={20} color="#7C3AED" />
            <Text style={{ fontSize: 15, fontWeight: '600', color: '#7C3AED' }}>Télécharger PDF Factur-X</Text>
          </TouchableOpacity>
          {facture.statut === 'BROUILLON' && (
            <TouchableOpacity style={[styles.actionBtn, styles.primaryBtn]} onPress={handleEmettre} disabled={actionLoading}>
              <Ionicons name="send" size={20} color="#FFF" /><Text style={styles.actionBtnTextWhite}>\u00c9mettre la facture</Text>
            </TouchableOpacity>
          )}
          {facture.statut !== 'PAYEE' && facture.statut !== 'ANNULEE' && (
            <TouchableOpacity style={[styles.actionBtn, styles.dangerBtn]} onPress={handleAnnuler} disabled={actionLoading}>
              <Ionicons name="close-circle" size={20} color="#FFF" /><Text style={styles.actionBtnTextWhite}>Annuler la facture</Text>
            </TouchableOpacity>
          )}
        </View>
      </ScrollView>

      {/* Paiement Modal */}
      <Modal visible={showPaiementModal} animationType="slide" presentationStyle="pageSheet">
        <SafeAreaView style={styles.modalContainer}>
          <View style={styles.modalHeader}>
            <Text style={styles.modalTitle}>Enregistrer un paiement</Text>
            <TouchableOpacity onPress={() => setShowPaiementModal(false)}><Ionicons name="close" size={24} color="#64748B" /></TouchableOpacity>
          </View>
          <View style={styles.modalContent}>
            <Text style={styles.modalLabel}>Montant</Text>
            <View style={styles.montantInput}>
              <TextInput style={styles.montantField} value={paiementMontant} onChangeText={setPaiementMontant} placeholder={`Max: ${formatCurrency(resteAPayer)}`} placeholderTextColor="#94A3B8" keyboardType="decimal-pad" />
              <Text style={styles.montantCurrency}>\u20ac</Text>
            </View>
            <Text style={styles.modalLabel}>Mode de paiement</Text>
            <View style={styles.modesGrid}>
              {modesPaiement.map(mode => (
                <TouchableOpacity key={mode} style={[styles.modeOption, paiementMode === mode && styles.modeOptionActive]} onPress={() => setPaiementMode(mode)}>
                  <Text style={[styles.modeOptionText, paiementMode === mode && styles.modeOptionTextActive]}>{mode}</Text>
                </TouchableOpacity>
              ))}
            </View>
            <TouchableOpacity style={styles.confirmBtn} onPress={handleAddPaiement} disabled={actionLoading}>
              {actionLoading ? <ActivityIndicator color="#FFF" /> : <Text style={styles.confirmBtnText}>Enregistrer le paiement</Text>}
            </TouchableOpacity>
          </View>
        </SafeAreaView>
      </Modal>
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
  factureIcon: { width: 56, height: 56, borderRadius: 14, justifyContent: 'center', alignItems: 'center' },
  factureNumero: { fontSize: 24, fontWeight: '700', color: '#1E293B', marginBottom: 4 },
  factureDate: { fontSize: 14, color: '#64748B' },
  typeTransactionBadge: { backgroundColor: '#F1F5F9', paddingHorizontal: 12, paddingVertical: 4, borderRadius: 12, marginTop: 8 },
  typeTransactionText: { fontSize: 12, fontWeight: '600', color: '#64748B' },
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
  totalTTCValue: { fontSize: 22, fontWeight: '700', color: '#2563EB' },
  paiementHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  addPaiementBtn: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#D1FAE5', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8, gap: 4 },
  addPaiementText: { fontSize: 13, fontWeight: '600', color: '#16A34A' },
  noPaiement: { backgroundColor: '#FFF', padding: 20, borderRadius: 12, alignItems: 'center' },
  noPaiementText: { color: '#94A3B8' },
  paiementItem: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#FFF', padding: 14, borderRadius: 10, marginBottom: 8, gap: 12 },
  paiementInfo: { flex: 1 },
  paiementDate: { fontSize: 14, fontWeight: '500', color: '#1E293B' },
  paiementMode: { fontSize: 12, color: '#64748B' },
  paiementMontant: { fontSize: 16, fontWeight: '700', color: '#16A34A' },
  soldeCard: { backgroundColor: '#F8FAFC', borderRadius: 10, padding: 14, marginTop: 8 },
  soldeRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 4 },
  soldeLabel: { fontSize: 14, color: '#64748B' },
  soldePaye: { fontSize: 14, fontWeight: '600', color: '#16A34A' },
  soldeReste: { fontSize: 14, fontWeight: '700', color: '#DC2626' },
  eReportingCard: { backgroundColor: '#FFF', borderRadius: 12, padding: 16 },
  eReportingStatus: { fontSize: 14, color: '#64748B', marginBottom: 12 },
  eReportingBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', backgroundColor: '#7C3AED', padding: 12, borderRadius: 8, gap: 8 },
  eReportingBtnText: { fontSize: 14, fontWeight: '600', color: '#FFF' },
  actionBtn: { flexDirection: 'row', alignItems: 'center', padding: 16, borderRadius: 12, marginBottom: 8, gap: 12, justifyContent: 'center' },
  primaryBtn: { backgroundColor: '#2563EB' },
  dangerBtn: { backgroundColor: '#DC2626' },
  actionBtnTextWhite: { fontSize: 15, fontWeight: '600', color: '#FFF' },
  modalContainer: { flex: 1, backgroundColor: '#F8FAFC' },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 16, backgroundColor: '#FFF', borderBottomWidth: 1, borderBottomColor: '#E2E8F0' },
  modalTitle: { fontSize: 18, fontWeight: '700', color: '#1E293B' },
  modalContent: { padding: 16 },
  modalLabel: { fontSize: 14, fontWeight: '600', color: '#475569', marginBottom: 8, marginTop: 16 },
  montantInput: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#FFF', borderRadius: 12, borderWidth: 1, borderColor: '#E2E8F0' },
  montantField: { flex: 1, padding: 16, fontSize: 24, fontWeight: '700', color: '#1E293B' },
  montantCurrency: { fontSize: 24, fontWeight: '700', color: '#64748B', paddingRight: 16 },
  modesGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  modeOption: { backgroundColor: '#FFF', paddingHorizontal: 16, paddingVertical: 10, borderRadius: 8, borderWidth: 1, borderColor: '#E2E8F0' },
  modeOptionActive: { backgroundColor: '#2563EB', borderColor: '#2563EB' },
  modeOptionText: { fontSize: 14, color: '#64748B' },
  modeOptionTextActive: { color: '#FFF', fontWeight: '600' },
  confirmBtn: { backgroundColor: '#16A34A', padding: 16, borderRadius: 12, alignItems: 'center', marginTop: 32 },
  confirmBtnText: { fontSize: 16, fontWeight: '700', color: '#FFF' },
});
