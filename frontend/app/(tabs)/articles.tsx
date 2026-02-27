import React, { useEffect, useState, useCallback } from 'react';
import { View, Text, StyleSheet, FlatList, TextInput, TouchableOpacity, RefreshControl, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { getArticles } from '../../src/services/api';
import { Article } from '../../src/types';
import { EmptyState } from '../../src/components/EmptyState';

const formatCurrency = (amount: number) => {
  return new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR' }).format(amount);
};

export default function ArticlesScreen() {
  const router = useRouter();
  const [articles, setArticles] = useState<Article[]>([]);
  const [filteredArticles, setFilteredArticles] = useState<Article[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [search, setSearch] = useState('');

  const fetchArticles = async () => {
    try {
      const data = await getArticles();
      setArticles(data);
      setFilteredArticles(data);
    } catch (error) {
      console.error('Erreur chargement articles:', error);
    } finally {
      setLoading(false);
    }
  };

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    await fetchArticles();
    setRefreshing(false);
  }, []);

  useEffect(() => {
    fetchArticles();
  }, []);

  useEffect(() => {
    if (search.trim() === '') {
      setFilteredArticles(articles);
    } else {
      const filtered = articles.filter(a => {
        const searchLower = search.toLowerCase();
        return (
          a.reference?.toLowerCase().includes(searchLower) ||
          a.libelle.toLowerCase().includes(searchLower)
        );
      });
      setFilteredArticles(filtered);
    }
  }, [search, articles]);

  const renderArticle = ({ item }: { item: Article }) => (
    <TouchableOpacity
      style={styles.articleCard}
      onPress={() => router.push(`/articles/${item._id}`)}
      activeOpacity={0.7}
    >
      <View style={styles.articleIcon}>
        <Ionicons name="cube" size={24} color="#7C3AED" />
      </View>
      <View style={styles.articleInfo}>
        <Text style={styles.articleRef}>{item.reference || 'Sans r\u00e9f.'}</Text>
        <Text style={styles.articleName} numberOfLines={1}>{item.libelle}</Text>
        {item.description && (
          <Text style={styles.articleDesc} numberOfLines={1}>{item.description}</Text>
        )}
      </View>
      <View style={styles.articlePrice}>
        <Text style={styles.priceValue}>{formatCurrency(item.prix_unitaire_ht)}</Text>
        <Text style={styles.priceLabel}>HT</Text>
        <Text style={styles.tvaLabel}>TVA {item.taux_tva}%</Text>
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
            placeholder="Rechercher un article..."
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

      {filteredArticles.length === 0 ? (
        <EmptyState
          icon="cube"
          title="Aucun article"
          subtitle="Cr\u00e9ez vos articles et services"
          actionLabel="Ajouter un article"
          onAction={() => router.push('/articles/new')}
        />
      ) : (
        <FlatList
          data={filteredArticles}
          keyExtractor={(item) => item._id}
          renderItem={renderArticle}
          contentContainerStyle={styles.listContent}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor="#2563EB" />}
          showsVerticalScrollIndicator={false}
        />
      )}

      {/* FAB */}
      <TouchableOpacity
        style={styles.fab}
        onPress={() => router.push('/articles/new')}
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
  articleCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: '#FFF',
    padding: 16,
    borderRadius: 12,
    marginBottom: 8,
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.05,
    shadowRadius: 2,
    elevation: 1,
  },
  articleIcon: {
    width: 48,
    height: 48,
    borderRadius: 12,
    backgroundColor: '#F3E8FF',
    justifyContent: 'center',
    alignItems: 'center',
    marginRight: 12,
  },
  articleInfo: {
    flex: 1,
  },
  articleRef: {
    fontSize: 11,
    fontWeight: '600',
    color: '#7C3AED',
    marginBottom: 2,
  },
  articleName: {
    fontSize: 16,
    fontWeight: '600',
    color: '#1E293B',
    marginBottom: 2,
  },
  articleDesc: {
    fontSize: 13,
    color: '#64748B',
  },
  articlePrice: {
    alignItems: 'flex-end',
  },
  priceValue: {
    fontSize: 16,
    fontWeight: '700',
    color: '#1E293B',
  },
  priceLabel: {
    fontSize: 11,
    color: '#64748B',
  },
  tvaLabel: {
    fontSize: 10,
    color: '#94A3B8',
    marginTop: 2,
  },
  fab: {
    position: 'absolute',
    bottom: 24,
    right: 24,
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: '#7C3AED',
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#7C3AED',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 8,
  },
});
