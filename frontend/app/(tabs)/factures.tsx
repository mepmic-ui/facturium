import React, { useEffect, useState, useCallback } from 'react';
import { View, Text, StyleSheet, FlatList, TextInput, TouchableOpacity, RefreshControl, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter, useFocusEffect } from 'expo-router';
import { getFactures, getClients } from '../../src/services/api';
import { Facture, Client } from '../../src/types';
import { EmptyState } from '../../src/components/EmptyState';
import { StatusBadge } from '../../src/components/StatusBadge';

const formatCurrency = (amount: number) => {
  return new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' }).format(amount);
};

const formatDate = (dateStr: string) => {
  const date = new Date(dateStr);
  return date.toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', year: 'numeric' });
};

export default function FacturesScreen() {
  const router = useRouter();
  const [factures, setFactures] = useState<Facture[]>([]);
  const [clients, setClients] = useState<{ [key: string]: Client }>({});
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState('');
  const [filteredFactures, setFilteredFactures] = useState<Facture[]>([]);

  const fetchData = async () => {
    try {
      const [facturesData, clientsData] = await Promise.all([
        getFactures(),
        getClients()
      ]);
      setFactures(facturesData);
      setFilteredFactures(facturesData);
      
      const clientsMap: { [key: string]: Client } = {};
      clientsData.forEach(c => { clientsMap[c._id] = c; });
      setClients(clientsMap);
    } catch (error) {
      console.error('Erreur chargement factures:', error);
    } finally {
      setLoading(false);
    }
  };

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await fetchData();
    setRefreshing(false);
  }, []);

  useFocusEffect(
    useCallback(() => {
      fetchData();
    }, [])
  );

  useEffect(() => {
    if (search.trim() === '') {
      setFilteredFactures(factures);
    } else {
      const searchLower = search.toLowerCase();
      const filtered = factures.filter(f => {
        const client = clients[f.client_id];
        const clientName = client?.raison_sociale || `${client?.prenom || ''} ${client?.nom || ''}`;
        return (
          f.numero.toLowerCase().includes(searchLower) ||
          clientName.toLowerCase().includes(searchLower)
        );
      });
      setFilteredFactures(filtered);
    }
  }, [search, factures, clients]);

  const getClientName = (clientId: string) => {
    const client = clients[clientId];
    if (!client) return 'Client inconnu';
    if (client.type_client === 'B2B' && client.raison_sociale) {
      return client.raison_sociale;
    }
    return `${client.prenom || ''} ${client.nom || ''}`.trim() || 'Client sans nom';
  };

  const renderFacture = ({ item }: { item: Facture }) => (
    <TouchableOpacity
      style={styles.factureCard}
      onPress={() => router.push(`/factures/${item._id}`)}
      activeOpacity={0.7}
    >
      <View style={styles.factureHeader}>
        <View style={[styles.factureIcon, {
          backgroundColor: item.statut === 'PAYEE' ? '#D1FAE5' : 
                          item.statut === 'EMISE' ? '#DBEAFE' : 
                          item.statut === 'ANNULEE' ? '#FEE2E2' : '#FEF3C7'
        }]}>
          <Ionicons 
            name="receipt" 
            size={20} 
            color={item.statut === 'PAYEE' ? '#059669' : 
                  item.statut === 'EMISE' ? '#2563EB' : 
                  item.statut === 'ANNULEE' ? '#DC2626' : '#D97706'} 
          />
        </View>
        <View style={styles.factureInfo}>
          <Text style={styles.factureNumero}>{item.numero}</Text>
          <Text style={styles.factureClient} numberOfLines={1}>{getClientName(item.client_id)}</Text>
        </View>
        <StatusBadge status={item.statut} type="facture" />
      </View>
      <View style={styles.factureFooter}>
        <View style={styles.factureDate}>
          <Ionicons name="calendar-outline" size={14} color="#94A3B8" />
          <Text style={styles.factureDateText}>{formatDate(item.date_facture)}</Text>
        </View>
        <Text style={[styles.factureAmount, {
          color: item.statut === 'PAYEE' ? '#059669' : '#1E293B'
        }]}>{formatCurrency(item.total_ttc)}</Text>
      </View>
    </TouchableOpacity>
  );

  if (loading) {
    return (
      <SafeAreaView style={styles.container} edges={['bottom']}>
        <View style={styles.loadingContainer}>
          <ActivityIndicator size="large" color="#2563EB" />
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={['bottom']}>
      {/* Search Bar */}
      <View style={styles.searchContainer}>
        <View style={styles.searchInputWrapper}>
          <Ionicons name="search" size={20} color="#94A3B8" />
          <TextInput
            style={styles.searchInput}
            placeholder="Rechercher dans mes factures..."
            placeholderTextColor="#94A3B8"
            value={search}
            onChangeText={setSearch}
          />
          {search.length > 0 && (
            <TouchableOpacity onPress={() => setSearch('')}>
              <Ionicons name="close-circle" size={20} color="#94A3B8" />
            </TouchableOpacity>
          )}
        </View>
      </View>

      {filteredFactures.length === 0 ? (
        <EmptyState
          icon="receipt"
          title="Aucune facture"
          subtitle="Cr\u00e9ez votre premi\u00e8re facture ou transformez un devis"
          actionLabel="Cr\u00e9er une facture"
          onAction={() => router.push('/factures/new')}
        />
      ) : (
        <FlatList
          data={filteredFactures}
          keyExtractor={(item) => item._id}
          renderItem={renderFacture}
          contentContainerStyle={styles.listContent}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#2563EB" />}
          showsVerticalScrollIndicator={false}
        />
      )}

      {/* FAB */}
      <TouchableOpacity
        style={styles.fab}
        onPress={() => router.push('/factures/new')}
        activeOpacity={0.8}
      >
        <Ionicons name="add" size={28} color="#FFF" />
      </TouchableOpacity>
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
  searchContainer: {
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: '#FFF',
    borderBottomWidth: 1,
    borderBottomColor: '#E2E8F0',
  },
  searchInputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#F1F5F9',
    borderRadius: 12,
    paddingHorizontal: 12,
    height: 44,
  },
  searchInput: {
    flex: 1,
    marginLeft: 8,
    fontSize: 16,
    color: '#1E293B',
  },
  listContent: {
    padding: 16,
    paddingBottom: 100,
  },
  factureCard: {
    backgroundColor: '#FFF',
    borderRadius: 12,
    padding: 16,
    marginBottom: 10,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 1,
  },
  factureHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  factureIcon: {
    width: 40,
    height: 40,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  factureInfo: {
    flex: 1,
  },
  factureNumero: {
    fontSize: 15,
    fontWeight: '700',
    color: '#1E293B',
  },
  factureClient: {
    fontSize: 13,
    color: '#64748B',
    marginTop: 2,
  },
  factureFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  factureDate: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  factureDateText: {
    fontSize: 13,
    color: '#94A3B8',
  },
  factureAmount: {
    fontSize: 18,
    fontWeight: '700',
  },
  fab: {
    position: 'absolute',
    bottom: 24,
    right: 24,
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: '#2563EB',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#2563EB',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 8,
  },
});
