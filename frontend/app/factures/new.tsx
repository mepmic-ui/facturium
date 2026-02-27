import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TextInput, TouchableOpacity, KeyboardAvoidingView, Platform, Alert, ActivityIndicator, Modal, FlatList } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { createFacture, getClients, getArticles } from '../../src/services/api';
import { Client, Article, Ligne, TypeTransaction } from '../../src/types';

const formatCurrency = (amount: number) => {
  return new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' }).format(amount);
};

export default function NewFactureScreen() {
  const router = useRouter();
  const { client_id } = useLocalSearchParams<{ client_id?: string }>();
  const [loading, setLoading] = useState(false);
  const [clients, setClients] = useState<Client[]>([]);
  const [articles, setArticles] = useState<Article[]>([]);
  const [selectedClient, setSelectedClient] = useState<Client | null>(null);
  const [lignes, setLignes] = useState<Ligne[]>([]);
  const [typeTransaction, setTypeTransaction] = useState<TypeTransaction>('B2B');
  const [modePaiement, setModePaiement] = useState('');
  const [showClientModal, setShowClientModal] = useState(false);
  const [showArticleModal, setShowArticleModal] = useState(false);

  useEffect(() => {
    fetchData();
  }, []);

  const fetchData = async () => {
    try {
      const [clientsData, articlesData] = await Promise.all([getClients(), getArticles()]);
      setClients(clientsData);
      setArticles(articlesData);
      if (client_id) {
        const client = clientsData.find(c => c._id === client_id);
        if (client) {
          setSelectedClient(client);
          setTypeTransaction(client.type_client);
        }
      }
    } catch (error) {
      console.error('Erreur:', error);
    }
  };

  const getClientName = (client: Client) => {
    if (client.type_client === 'B2B' && client.raison_sociale) return client.raison_sociale;
    return `${client.prenom || ''} ${client.nom || ''}`.trim() || 'Client sans nom';
  };

  const addArticle = (article: Article) => {
    const newLigne: Ligne = {
      article_id: article._id,
      description: article.libelle,
      quantite: 1,
      prix_unitaire_ht: article.prix_unitaire_ht,
      taux_tva: article.taux_tva,
    };
    setLignes([...lignes, newLigne]);
    setShowArticleModal(false);
  };

  const addEmptyLine = () => {
    setLignes([...lignes, { description: '', quantite: 1, prix_unitaire_ht: 0, taux_tva: 20 }]);
  };

  const updateLigne = (index: number, key: keyof Ligne, value: any) => {
    const updated = [...lignes];
    updated[index] = { ...updated[index], [key]: value };
    setLignes(updated);
  };

  const removeLigne = (index: number) => {
    setLignes(lignes.filter((_, i) => i !== index));
  };

  const calculateTotals = () => {
    let totalHT = 0, totalTVA = 0;
    lignes.forEach(l => {
      const ht = l.quantite * l.prix_unitaire_ht;
      totalHT += ht;
      totalTVA += ht * (l.taux_tva / 100);
    });
    return { totalHT, totalTVA, totalTTC: totalHT + totalTVA };
  };

  const handleSubmit = async () => {
    if (!selectedClient) { Alert.alert('Erreur', 'Veuillez s\u00e9lectionner un client'); return; }
    if (lignes.length === 0) { Alert.alert('Erreur', 'Veuillez ajouter au moins une ligne'); return; }

    setLoading(true);
    try {
      await createFacture({
        client_id: selectedClient._id,
        lignes,
        type_transaction: typeTransaction,
        mode_paiement: modePaiement || undefined,
      });
      router.back();
    } catch (error) {
      Alert.alert('Erreur', 'Impossible de cr\u00e9er la facture');
    } finally {
      setLoading(false);
    }
  };

  const { totalHT, totalTVA, totalTTC } = calculateTotals();
  const modesPaiement = ['Virement', 'CB', 'Ch\u00e8que', 'Esp\u00e8ces', 'Pr\u00e9l\u00e8vement'];

  return (
    <SafeAreaView style={styles.container} edges={['bottom']}>
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.keyboardView}>
        <ScrollView style={styles.scrollView} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
          {/* Client */}
          <Text style={styles.sectionTitle}>Client *</Text>
          <TouchableOpacity style={styles.selectBtn} onPress={() => setShowClientModal(true)}>
            {selectedClient ? (
              <View style={styles.selectedItem}>
                <Ionicons name={selectedClient.type_client === 'B2B' ? 'business' : 'person'} size={20} color="#2563EB" />
                <Text style={styles.selectedText}>{getClientName(selectedClient)}</Text>
              </View>
            ) : (
              <Text style={styles.placeholderText}>S\u00e9lectionner un client</Text>
            )}
            <Ionicons name="chevron-down" size={20} color="#94A3B8" />
          </TouchableOpacity>

          {/* Type transaction */}
          <Text style={styles.sectionTitle}>Type de transaction</Text>
          <View style={styles.typeSelector}>
            {(['B2B', 'B2C', 'EXPORT'] as TypeTransaction[]).map(type => (
              <TouchableOpacity key={type} style={[styles.typeBtn, typeTransaction === type && styles.typeBtnActive]} onPress={() => setTypeTransaction(type)}>
                <Text style={[styles.typeText, typeTransaction === type && styles.typeTextActive]}>{type}</Text>
              </TouchableOpacity>
            ))}
          </View>

          {/* Mode paiement */}
          <Text style={styles.sectionTitle}>Mode de paiement</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.modeScroll}>
            {modesPaiement.map(mode => (
              <TouchableOpacity key={mode} style={[styles.modeBtn, modePaiement === mode && styles.modeBtnActive]} onPress={() => setModePaiement(mode)}>
                <Text style={[styles.modeText, modePaiement === mode && styles.modeTextActive]}>{mode}</Text>
              </TouchableOpacity>
            ))}
          </ScrollView>

          {/* Lignes */}
          <View style={styles.lignesHeader}>
            <Text style={styles.sectionTitle}>Lignes de la facture</Text>
            <View style={styles.addButtons}>
              <TouchableOpacity style={styles.addBtn} onPress={() => setShowArticleModal(true)}>
                <Ionicons name="cube" size={16} color="#7C3AED" /><Text style={styles.addBtnText}>Article</Text>
              </TouchableOpacity>
              <TouchableOpacity style={styles.addBtn} onPress={addEmptyLine}>
                <Ionicons name="add" size={16} color="#2563EB" /><Text style={[styles.addBtnText, { color: '#2563EB' }]}>Libre</Text>
              </TouchableOpacity>
            </View>
          </View>

          {lignes.length === 0 ? (
            <View style={styles.emptyLignes}><Ionicons name="receipt-outline" size={40} color="#CBD5E1" /><Text style={styles.emptyText}>Aucune ligne ajout\u00e9e</Text></View>
          ) : (
            lignes.map((ligne, index) => (
              <View key={index} style={styles.ligneCard}>
                <View style={styles.ligneHeader}><Text style={styles.ligneNumber}>Ligne {index + 1}</Text><TouchableOpacity onPress={() => removeLigne(index)}><Ionicons name="trash-outline" size={20} color="#DC2626" /></TouchableOpacity></View>
                <TextInput style={styles.ligneDesc} value={ligne.description || ''} onChangeText={(v) => updateLigne(index, 'description', v)} placeholder="Description" placeholderTextColor="#94A3B8" />
                <View style={styles.ligneRow}>
                  <View style={styles.ligneField}><Text style={styles.ligneLabel}>Qt\u00e9</Text><TextInput style={styles.ligneInput} value={String(ligne.quantite)} onChangeText={(v) => updateLigne(index, 'quantite', parseFloat(v) || 0)} keyboardType="decimal-pad" /></View>
                  <View style={[styles.ligneField, { flex: 2 }]}><Text style={styles.ligneLabel}>Prix HT</Text><TextInput style={styles.ligneInput} value={String(ligne.prix_unitaire_ht)} onChangeText={(v) => updateLigne(index, 'prix_unitaire_ht', parseFloat(v) || 0)} keyboardType="decimal-pad" /></View>
                  <View style={styles.ligneField}><Text style={styles.ligneLabel}>TVA %</Text><TextInput style={styles.ligneInput} value={String(ligne.taux_tva)} onChangeText={(v) => updateLigne(index, 'taux_tva', parseFloat(v) || 0)} keyboardType="decimal-pad" /></View>
                </View>
                <Text style={styles.ligneTotal}>Total: {formatCurrency(ligne.quantite * ligne.prix_unitaire_ht * (1 + ligne.taux_tva / 100))}</Text>
              </View>
            ))
          )}

          {/* Totaux */}
          <View style={styles.totalsCard}>
            <View style={styles.totalRow}><Text style={styles.totalLabel}>Total HT</Text><Text style={styles.totalValue}>{formatCurrency(totalHT)}</Text></View>
            <View style={styles.totalRow}><Text style={styles.totalLabel}>Total TVA</Text><Text style={styles.totalValue}>{formatCurrency(totalTVA)}</Text></View>
            <View style={[styles.totalRow, styles.totalTTCRow]}><Text style={styles.totalTTCLabel}>Total TTC</Text><Text style={styles.totalTTCValue}>{formatCurrency(totalTTC)}</Text></View>
          </View>
        </ScrollView>

        <View style={styles.footer}>
          <TouchableOpacity style={styles.submitBtn} onPress={handleSubmit} disabled={loading}>
            {loading ? <ActivityIndicator color="#FFF" /> : <><Ionicons name="checkmark" size={24} color="#FFF" /><Text style={styles.submitText}>Cr\u00e9er la facture</Text></>}
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>

      {/* Client Modal */}
      <Modal visible={showClientModal} animationType="slide" presentationStyle="pageSheet">
        <SafeAreaView style={styles.modalContainer}>
          <View style={styles.modalHeader}><Text style={styles.modalTitle}>S\u00e9lectionner un client</Text><TouchableOpacity onPress={() => setShowClientModal(false)}><Ionicons name="close" size={24} color="#64748B" /></TouchableOpacity></View>
          <FlatList data={clients} keyExtractor={(item) => item._id} renderItem={({ item }) => (
            <TouchableOpacity style={styles.modalItem} onPress={() => { setSelectedClient(item); setTypeTransaction(item.type_client); setShowClientModal(false); }}>
              <Ionicons name={item.type_client === 'B2B' ? 'business' : 'person'} size={24} color="#2563EB" />
              <View style={styles.modalItemInfo}><Text style={styles.modalItemTitle}>{getClientName(item)}</Text><Text style={styles.modalItemSubtitle}>{item.type_client}</Text></View>
            </TouchableOpacity>
          )} contentContainerStyle={styles.modalList} />
        </SafeAreaView>
      </Modal>

      {/* Article Modal */}
      <Modal visible={showArticleModal} animationType="slide" presentationStyle="pageSheet">
        <SafeAreaView style={styles.modalContainer}>
          <View style={styles.modalHeader}><Text style={styles.modalTitle}>Ajouter un article</Text><TouchableOpacity onPress={() => setShowArticleModal(false)}><Ionicons name="close" size={24} color="#64748B" /></TouchableOpacity></View>
          <FlatList data={articles} keyExtractor={(item) => item._id} renderItem={({ item }) => (
            <TouchableOpacity style={styles.modalItem} onPress={() => addArticle(item)}>
              <Ionicons name="cube" size={24} color="#7C3AED" />
              <View style={styles.modalItemInfo}><Text style={styles.modalItemTitle}>{item.libelle}</Text><Text style={styles.modalItemSubtitle}>{formatCurrency(item.prix_unitaire_ht)} HT</Text></View>
            </TouchableOpacity>
          )} contentContainerStyle={styles.modalList} ListEmptyComponent={<Text style={styles.emptyModalText}>Aucun article</Text>} />
        </SafeAreaView>
      </Modal>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F8FAFC' },
  keyboardView: { flex: 1 },
  scrollView: { flex: 1 },
  content: { padding: 16, paddingBottom: 32 },
  sectionTitle: { fontSize: 16, fontWeight: '700', color: '#1E293B', marginBottom: 8, marginTop: 16 },
  selectBtn: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', backgroundColor: '#FFF', borderRadius: 10, padding: 14, borderWidth: 1, borderColor: '#E2E8F0' },
  selectedItem: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  selectedText: { fontSize: 16, color: '#1E293B', fontWeight: '500' },
  placeholderText: { fontSize: 16, color: '#94A3B8' },
  typeSelector: { flexDirection: 'row', gap: 8 },
  typeBtn: { flex: 1, backgroundColor: '#FFF', borderRadius: 10, padding: 12, alignItems: 'center', borderWidth: 2, borderColor: '#E2E8F0' },
  typeBtnActive: { backgroundColor: '#2563EB', borderColor: '#2563EB' },
  typeText: { fontSize: 14, fontWeight: '600', color: '#64748B' },
  typeTextActive: { color: '#FFF' },
  modeScroll: { marginBottom: 8 },
  modeBtn: { backgroundColor: '#FFF', borderRadius: 20, paddingHorizontal: 16, paddingVertical: 8, marginRight: 8, borderWidth: 1, borderColor: '#E2E8F0' },
  modeBtnActive: { backgroundColor: '#EFF6FF', borderColor: '#2563EB' },
  modeText: { fontSize: 14, color: '#64748B' },
  modeTextActive: { color: '#2563EB', fontWeight: '600' },
  lignesHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 16, marginBottom: 8 },
  addButtons: { flexDirection: 'row', gap: 8 },
  addBtn: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#F3E8FF', paddingHorizontal: 12, paddingVertical: 6, borderRadius: 8, gap: 4 },
  addBtnText: { fontSize: 13, fontWeight: '600', color: '#7C3AED' },
  emptyLignes: { backgroundColor: '#FFF', borderRadius: 12, padding: 32, alignItems: 'center', borderWidth: 2, borderColor: '#E2E8F0', borderStyle: 'dashed' },
  emptyText: { fontSize: 14, color: '#94A3B8', marginTop: 8 },
  ligneCard: { backgroundColor: '#FFF', borderRadius: 12, padding: 16, marginBottom: 12, shadowColor: '#000', shadowOffset: { width: 0, height: 1 }, shadowOpacity: 0.05, shadowRadius: 2, elevation: 1 },
  ligneHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 },
  ligneNumber: { fontSize: 12, fontWeight: '600', color: '#64748B' },
  ligneDesc: { backgroundColor: '#F8FAFC', borderRadius: 8, padding: 12, fontSize: 15, color: '#1E293B', marginBottom: 12 },
  ligneRow: { flexDirection: 'row', gap: 8 },
  ligneField: { flex: 1 },
  ligneLabel: { fontSize: 11, fontWeight: '600', color: '#64748B', marginBottom: 4 },
  ligneInput: { backgroundColor: '#F8FAFC', borderRadius: 8, padding: 10, fontSize: 14, color: '#1E293B', textAlign: 'center' },
  ligneTotal: { fontSize: 14, fontWeight: '600', color: '#2563EB', textAlign: 'right', marginTop: 12 },
  totalsCard: { backgroundColor: '#FFF', borderRadius: 12, padding: 16, marginTop: 16 },
  totalRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 8 },
  totalLabel: { fontSize: 15, color: '#64748B' },
  totalValue: { fontSize: 15, fontWeight: '600', color: '#1E293B' },
  totalTTCRow: { borderTopWidth: 1, borderTopColor: '#E2E8F0', marginTop: 8, paddingTop: 12 },
  totalTTCLabel: { fontSize: 17, fontWeight: '700', color: '#1E293B' },
  totalTTCValue: { fontSize: 20, fontWeight: '700', color: '#2563EB' },
  footer: { padding: 16, backgroundColor: '#FFF', borderTopWidth: 1, borderTopColor: '#E2E8F0' },
  submitBtn: { backgroundColor: '#2563EB', borderRadius: 12, padding: 16, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 8 },
  submitText: { color: '#FFF', fontSize: 16, fontWeight: '700' },
  modalContainer: { flex: 1, backgroundColor: '#F8FAFC' },
  modalHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: 16, backgroundColor: '#FFF', borderBottomWidth: 1, borderBottomColor: '#E2E8F0' },
  modalTitle: { fontSize: 18, fontWeight: '700', color: '#1E293B' },
  modalList: { padding: 16 },
  modalItem: { flexDirection: 'row', alignItems: 'center', backgroundColor: '#FFF', padding: 16, borderRadius: 12, marginBottom: 8, gap: 12 },
  modalItemInfo: { flex: 1 },
  modalItemTitle: { fontSize: 16, fontWeight: '600', color: '#1E293B' },
  modalItemSubtitle: { fontSize: 13, color: '#64748B', marginTop: 2 },
  emptyModalText: { textAlign: 'center', color: '#94A3B8', marginTop: 32 },
});
