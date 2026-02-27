import React, { useEffect, useState, useCallback } from 'react';
import { View, Text, StyleSheet, FlatList, TextInput, TouchableOpacity, RefreshControl, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter, useFocusEffect } from 'expo-router';
import { getDevisList, getClients } from '../../src/services/api';
import { Devis, Client } from '../../src/types';
import { EmptyState } from '../../src/components/EmptyState';
import { StatusBadge } from '../../src/components/StatusBadge';

const formatCurrency = (amount: number) => {
  return new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' }).format(amount);
};

const formatDate = (dateStr: string) => {
  const date = new Date(dateStr);
  return date.toLocaleDateString('fr-FR', { day: '2-digit', month: 'short', year: 'numeric' });
};

export default function DevisScreen() {
  const router = useRouter();
  const [devisList, setDevisList] = useState<Devis[]>([]);
  const [clients, setClients] = useState<{ [key: string]: Client }>({});
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState('');
  const [filteredDevis, setFilteredDevis] = useState<Devis[]>([]);

  const fetchData = async () => {
    try {
      const [devisData, clientsData] = await Promise.all([
        getDevisList(),
        getClients()
      ]);
      setDevisList(devisData);
      setFilteredDevis(devisData);
      
      const clientsMap: { [key: string]: Client } = {};
      clientsData.forEach(c => { clientsMap[c._id] = c; });
      setClients(clientsMap);
    } catch (error) {
      console.error('Erreur chargement devis:', error);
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
      setFilteredDevis(devisList);
    } else {
      const searchLower = search.toLowerCase();
      const filtered = devisList.filter(d => {
        const client = clients[d.client_id];
        const clientName = client?.raison_sociale || `${client?.prenom || ''} ${client?.nom || ''}`;
        return (
          d.numero.toLowerCase().includes(searchLower) ||
          clientName.toLowerCase().includes(searchLower)
        );
      });
      setFilteredDevis(filtered);
    }
  }, [search, devisList, clients]);

  const getClientName = (clientId: string) => {
    const client = clients[clientId];
    if (!client) return 'Client inconnu';
    if (client.type_client === 'B2B' && client.raison_sociale) {
      return client.raison_sociale;
    }
    return `${client.prenom || ''} ${client.nom || ''}`.trim() || 'Client sans nom';
  };

  const renderDevis = ({ item }: { item: Devis }) => (
    <TouchableOpacity
      style={styles.devisCard}
      onPress={() => router.push(`/devis/${item._id}`)}
      activeOpacity={0.7}
    >
      <View style={styles.devisHeader}>
        <View style={styles.devisIcon}>
          <Ionicons name="document-text" size={20} color="#D97706" />
        </View>
        <View style={styles.devisInfo}>
          <Text style={styles.devisNumero}>{item.numero}</Text>
          <Text style={styles.devisClient} numberOfLines={1}>{getClientName(item.client_id)}</Text>
        </View>
        <StatusBadge status={item.statut} type="devis" />
      </View>
      <View style={styles.devisFooter}>
        <View style={styles.devisDate}>
          <Ionicons name="calendar-outline" size={14} color="#94A3B8" />
          <Text style={styles.devisDateText}>{formatDate(item.date_devis)}</Text>
        </View>
        <Text style={styles.devisAmount}>{formatCurrency(item.total_ttc)}</Text>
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
            placeholder="Rechercher dans mes devis..."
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

      {filteredDevis.length === 0 ? (
        <EmptyState
          icon="document-text"
          title="Aucun devis"
          subtitle="Cr\u00e9ez votre premier devis"
          actionLabel="Cr\u00e9er un devis"
          onAction={() => router.push('/devis/new')}
        />
      ) : (
        <FlatList
          data={filteredDevis}
          keyExtractor={(item) => item._id}
          renderItem={renderDevis}
          contentContainerStyle={styles.listContent}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#2563EB" />}
          showsVerticalScrollIndicator={false}
        />
      )}

      {/* FAB */}
      <TouchableOpacity
        style={styles.fab}
        onPress={() => router.push('/devis/new')}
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
  devisCard: {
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
  devisHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: 12,
  },
  devisIcon: {
    width: 40,
    height: 40,
    borderRadius: 10,
    backgroundColor: '#FEF3C7',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  devisInfo: {
    flex: 1,
  },
  devisNumero: {
    fontSize: 15,
    fontWeight: '700',
    color: '#1E293B',
  },
  devisClient: {
    fontSize: 13,
    color: '#64748B',
    marginTop: 2,
  },
  devisFooter: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: '#F1F5F9',
  },
  devisDate: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
  },
  devisDateText: {
    fontSize: 13,
    color: '#94A3B8',
  },
  devisAmount: {
    fontSize: 18,
    fontWeight: '700',
    color: '#1E293B',
  },
  fab: {
    position: 'absolute',
    bottom: 24,
    right: 24,
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: '#D97706',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#D97706',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 8,
  },
});
