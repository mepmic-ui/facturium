import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, Alert, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter, useLocalSearchParams } from 'expo-router';
import { getClient, deleteClient } from '../../src/services/api';
import { Client } from '../../src/types';

export default function ClientDetailScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();
  const [client, setClient] = useState<Client | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetchClient();
  }, [id]);

  const fetchClient = async () => {
    if (!id) return;
    try {
      const data = await getClient(id);
      setClient(data);
    } catch (error) {
      Alert.alert('Erreur', 'Client introuvable');
      router.back();
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = () => {
    Alert.alert(
      'Supprimer le client',
      '\u00cates-vous s\u00fbr de vouloir supprimer ce client ?',
      [
        { text: 'Annuler', style: 'cancel' },
        {
          text: 'Supprimer',
          style: 'destructive',
          onPress: async () => {
            try {
              await deleteClient(id!);
              router.back();
            } catch (error) {
              Alert.alert('Erreur', 'Impossible de supprimer le client');
            }
          },
        },
      ]
    );
  };

  const getClientName = () => {
    if (!client) return '';
    if (client.type_client === 'B2B' && client.raison_sociale) {
      return client.raison_sociale;
    }
    return `${client.prenom || ''} ${client.nom || ''}`.trim() || 'Client sans nom';
  };

  if (loading) {
    return (
      <SafeAreaView style={styles.container} edges={['bottom']}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#2563EB" />
        </View>
      </SafeAreaView>
    );
  }

  if (!client) return null;

  return (
    <SafeAreaView style={styles.container} edges={['bottom']}>
      <ScrollView style={styles.scrollView} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {/* Header Card */}
        <View style={styles.headerCard}>
          <View style={[styles.avatar, { backgroundColor: client.type_client === 'B2B' ? '#EFF6FF' : '#F0FDF4' }]}>
            <Ionicons
              name={client.type_client === 'B2B' ? 'business' : 'person'}
              size={40}
              color={client.type_client === 'B2B' ? '#2563EB' : '#16A34A'}
            />
          </View>
          <Text style={styles.clientName}>{getClientName()}</Text>
          <View style={styles.typeBadge}>
            <Text style={styles.typeBadgeText}>{client.type_client}</Text>
          </View>
        </View>

        {/* Contact Section */}
        {(client.email || client.telephone) && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Contact</Text>
            {client.email && (
              <View style={styles.infoRow}>
                <Ionicons name="mail-outline" size={20} color="#64748B" />
                <Text style={styles.infoText}>{client.email}</Text>
              </View>
            )}
            {client.telephone && (
              <View style={styles.infoRow}>
                <Ionicons name="call-outline" size={20} color="#64748B" />
                <Text style={styles.infoText}>{client.telephone}</Text>
              </View>
            )}
          </View>
        )}

        {/* Business Info (B2B) */}
        {client.type_client === 'B2B' && (client.siret || client.tva_intracom) && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Informations entreprise</Text>
            {client.siret && (
              <View style={styles.infoRow}>
                <Ionicons name="document-text-outline" size={20} color="#64748B" />
                <Text style={styles.infoLabel}>SIRET:</Text>
                <Text style={styles.infoText}>{client.siret}</Text>
              </View>
            )}
            {client.tva_intracom && (
              <View style={styles.infoRow}>
                <Ionicons name="globe-outline" size={20} color="#64748B" />
                <Text style={styles.infoLabel}>TVA:</Text>
                <Text style={styles.infoText}>{client.tva_intracom}</Text>
              </View>
            )}
          </View>
        )}

        {/* Address Section */}
        {(client.adresse_ligne1 || client.ville) && (
          <View style={styles.section}>
            <Text style={styles.sectionTitle}>Adresse</Text>
            <View style={styles.addressCard}>
              <Ionicons name="location-outline" size={20} color="#64748B" />
              <View style={styles.addressContent}>
                {client.adresse_ligne1 && <Text style={styles.addressText}>{client.adresse_ligne1}</Text>}
                {client.adresse_ligne2 && <Text style={styles.addressText}>{client.adresse_ligne2}</Text>}
                <Text style={styles.addressText}>
                  {[client.code_postal, client.ville].filter(Boolean).join(' ')}
                </Text>
                {client.pays && <Text style={styles.addressText}>{client.pays}</Text>}
              </View>
            </View>
          </View>
        )}

        {/* Actions */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Actions</Text>
          <TouchableOpacity style={styles.actionBtn} onPress={() => router.push(`/devis/new?client_id=${id}`)}>
            <Ionicons name="document-text" size={20} color="#D97706" />
            <Text style={styles.actionText}>Cr\u00e9er un devis</Text>
            <Ionicons name="chevron-forward" size={20} color="#CBD5E1" />
          </TouchableOpacity>
          <TouchableOpacity style={styles.actionBtn} onPress={() => router.push(`/factures/new?client_id=${id}`)}>
            <Ionicons name="receipt" size={20} color="#2563EB" />
            <Text style={styles.actionText}>Cr\u00e9er une facture</Text>
            <Ionicons name="chevron-forward" size={20} color="#CBD5E1" />
          </TouchableOpacity>
          <TouchableOpacity style={[styles.actionBtn, styles.deleteBtn]} onPress={handleDelete}>
            <Ionicons name="trash-outline" size={20} color="#DC2626" />
            <Text style={[styles.actionText, { color: '#DC2626' }]}>Supprimer le client</Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  loadingContainer: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
  },
  scrollView: {
    flex: 1,
  },
  content: {
    padding: 16,
    paddingBottom: 32,
  },
  headerCard: {
    backgroundColor: '#FFF',
    borderRadius: 16,
    padding: 24,
    alignItems: 'center',
    marginBottom: 16,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.1,
    shadowRadius: 4,
    elevation: 3,
  },
  avatar: {
    width: 80,
    height: 80,
    borderRadius: 40,
    justifyContent: 'center',
    alignItems: 'center',
    marginBottom: 16,
  },
  clientName: {
    fontSize: 22,
    fontWeight: '700',
    color: '#1E293B',
    textAlign: 'center',
    marginBottom: 8,
  },
  typeBadge: {
    backgroundColor: '#EFF6FF',
    paddingHorizontal: 16,
    paddingVertical: 6,
    borderRadius: 20,
  },
  typeBadgeText: {
    fontSize: 14,
    fontWeight: '600',
    color: '#2563EB',
  },
  section: {
    marginBottom: 20,
  },
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#1E293B',
    marginBottom: 12,
  },
  infoRow: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFF',
    padding: 14,
    borderRadius: 10,
    marginBottom: 8,
    gap: 12,
  },
  infoLabel: {
    fontSize: 14,
    color: '#64748B',
    fontWeight: '500',
  },
  infoText: {
    fontSize: 15,
    color: '#1E293B',
    flex: 1,
  },
  addressCard: {
    flexDirection: 'row',
    backgroundColor: '#FFF',
    padding: 16,
    borderRadius: 12,
    gap: 12,
  },
  addressContent: {
    flex: 1,
  },
  addressText: {
    fontSize: 15,
    color: '#1E293B',
    lineHeight: 22,
  },
  actionBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFF',
    padding: 16,
    borderRadius: 12,
    marginBottom: 8,
    gap: 12,
  },
  actionText: {
    flex: 1,
    fontSize: 15,
    fontWeight: '600',
    color: '#1E293B',
  },
  deleteBtn: {
    marginTop: 8,
    borderWidth: 1,
    borderColor: '#FEE2E2',
    backgroundColor: '#FFF5F5',
  },
});
