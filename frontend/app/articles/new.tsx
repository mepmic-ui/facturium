import React, { useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TextInput, TouchableOpacity, KeyboardAvoidingView, Platform, Alert, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { createArticle } from '../../src/services/api';

export default function NewArticleScreen() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [form, setForm] = useState({
    reference: '',
    libelle: '',
    description: '',
    prix_unitaire_ht: '',
    taux_tva: '20',
  });

  const handleSubmit = async () => {
    if (!form.libelle) {
      Alert.alert('Erreur', 'Le libell\u00e9 est obligatoire');
      return;
    }
    if (!form.prix_unitaire_ht || isNaN(parseFloat(form.prix_unitaire_ht))) {
      Alert.alert('Erreur', 'Le prix unitaire HT est obligatoire');
      return;
    }

    setLoading(true);
    try {
      await createArticle({
        reference: form.reference || undefined,
        libelle: form.libelle,
        description: form.description || undefined,
        prix_unitaire_ht: parseFloat(form.prix_unitaire_ht),
        taux_tva: parseFloat(form.taux_tva) || 20,
      });
      router.back();
    } catch (error) {
      Alert.alert('Erreur', 'Impossible de cr\u00e9er l\'article');
    } finally {
      setLoading(false);
    }
  };

  const updateForm = (key: string, value: string) => {
    setForm(prev => ({ ...prev, [key]: value }));
  };

  const tvaOptions = ['0', '5.5', '10', '20'];

  return (
    <SafeAreaView style={styles.container} edges={['bottom']}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.keyboardView}
      >
        <ScrollView style={styles.scrollView} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
          {/* Icon */}
          <View style={styles.iconContainer}>
            <View style={styles.icon}>
              <Ionicons name="cube" size={40} color="#7C3AED" />
            </View>
          </View>

          {/* Reference */}
          <View style={styles.inputGroup}>
            <Text style={styles.label}>R\u00e9f\u00e9rence</Text>
            <TextInput
              style={styles.input}
              value={form.reference}
              onChangeText={(v) => updateForm('reference', v)}
              placeholder="G\u00e9n\u00e9r\u00e9e automatiquement si vide"
              placeholderTextColor="#94A3B8"
            />
          </View>

          {/* Libellé */}
          <View style={styles.inputGroup}>
            <Text style={styles.label}>Libell\u00e9 *</Text>
            <TextInput
              style={styles.input}
              value={form.libelle}
              onChangeText={(v) => updateForm('libelle', v)}
              placeholder="Nom du produit ou service"
              placeholderTextColor="#94A3B8"
            />
          </View>

          {/* Description */}
          <View style={styles.inputGroup}>
            <Text style={styles.label}>Description</Text>
            <TextInput
              style={[styles.input, styles.textArea]}
              value={form.description}
              onChangeText={(v) => updateForm('description', v)}
              placeholder="Description d\u00e9taill\u00e9e..."
              placeholderTextColor="#94A3B8"
              multiline
              numberOfLines={4}
              textAlignVertical="top"
            />
          </View>

          {/* Prix */}
          <View style={styles.inputGroup}>
            <Text style={styles.label}>Prix unitaire HT *</Text>
            <View style={styles.priceInput}>
              <TextInput
                style={[styles.input, { flex: 1 }]}
                value={form.prix_unitaire_ht}
                onChangeText={(v) => updateForm('prix_unitaire_ht', v)}
                placeholder="0.00"
                placeholderTextColor="#94A3B8"
                keyboardType="decimal-pad"
              />
              <View style={styles.currency}>
                <Text style={styles.currencyText}>\u20ac</Text>
              </View>
            </View>
          </View>

          {/* TVA */}
          <View style={styles.inputGroup}>
            <Text style={styles.label}>Taux de TVA</Text>
            <View style={styles.tvaSelector}>
              {tvaOptions.map((tva) => (
                <TouchableOpacity
                  key={tva}
                  style={[styles.tvaBtn, form.taux_tva === tva && styles.tvaBtnActive]}
                  onPress={() => updateForm('taux_tva', tva)}
                >
                  <Text style={[styles.tvaText, form.taux_tva === tva && styles.tvaTextActive]}>{tva}%</Text>
                </TouchableOpacity>
              ))}
            </View>
          </View>

          {/* Preview */}
          <View style={styles.previewCard}>
            <Text style={styles.previewTitle}>Aper\u00e7u</Text>
            <View style={styles.previewRow}>
              <Text style={styles.previewLabel}>Prix HT</Text>
              <Text style={styles.previewValue}>{form.prix_unitaire_ht || '0.00'} \u20ac</Text>
            </View>
            <View style={styles.previewRow}>
              <Text style={styles.previewLabel}>TVA ({form.taux_tva}%)</Text>
              <Text style={styles.previewValue}>
                {((parseFloat(form.prix_unitaire_ht) || 0) * (parseFloat(form.taux_tva) / 100)).toFixed(2)} \u20ac
              </Text>
            </View>
            <View style={[styles.previewRow, styles.previewTotal]}>
              <Text style={styles.previewTotalLabel}>Prix TTC</Text>
              <Text style={styles.previewTotalValue}>
                {((parseFloat(form.prix_unitaire_ht) || 0) * (1 + parseFloat(form.taux_tva) / 100)).toFixed(2)} \u20ac
              </Text>
            </View>
          </View>
        </ScrollView>

        {/* Submit Button */}
        <View style={styles.footer}>
          <TouchableOpacity style={styles.submitBtn} onPress={handleSubmit} disabled={loading}>
            {loading ? (
              <ActivityIndicator color="#FFF" />
            ) : (
              <>
                <Ionicons name="checkmark" size={24} color="#FFF" />
                <Text style={styles.submitText}>Cr\u00e9er l'article</Text>
              </>
            )}
          </TouchableOpacity>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#F8FAFC',
  },
  keyboardView: {
    flex: 1,
  },
  scrollView: {
    flex: 1,
  },
  content: {
    padding: 16,
    paddingBottom: 32,
  },
  iconContainer: {
    alignItems: 'center',
    marginBottom: 24,
  },
  icon: {
    width: 80,
    height: 80,
    borderRadius: 20,
    backgroundColor: '#F3E8FF',
    justifyContent: 'center',
    alignItems: 'center',
  },
  inputGroup: {
    marginBottom: 16,
  },
  label: {
    fontSize: 14,
    fontWeight: '600',
    color: '#475569',
    marginBottom: 6,
  },
  input: {
    backgroundColor: '#FFF',
    borderRadius: 10,
    padding: 14,
    fontSize: 16,
    color: '#1E293B',
    borderWidth: 1,
    borderColor: '#E2E8F0',
  },
  textArea: {
    minHeight: 100,
  },
  priceInput: {
    flexDirection: 'row',
    gap: 8,
  },
  currency: {
    backgroundColor: '#F1F5F9',
    borderRadius: 10,
    paddingHorizontal: 20,
    justifyContent: 'center',
    alignItems: 'center',
  },
  currencyText: {
    fontSize: 18,
    fontWeight: '700',
    color: '#64748B',
  },
  tvaSelector: {
    flexDirection: 'row',
    gap: 8,
  },
  tvaBtn: {
    flex: 1,
    backgroundColor: '#FFF',
    borderRadius: 10,
    padding: 14,
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#E2E8F0',
  },
  tvaBtnActive: {
    backgroundColor: '#7C3AED',
    borderColor: '#7C3AED',
  },
  tvaText: {
    fontSize: 16,
    fontWeight: '600',
    color: '#64748B',
  },
  tvaTextActive: {
    color: '#FFF',
  },
  previewCard: {
    backgroundColor: '#FFF',
    borderRadius: 12,
    padding: 16,
    marginTop: 8,
  },
  previewTitle: {
    fontSize: 14,
    fontWeight: '700',
    color: '#1E293B',
    marginBottom: 12,
  },
  previewRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 8,
  },
  previewLabel: {
    fontSize: 14,
    color: '#64748B',
  },
  previewValue: {
    fontSize: 14,
    fontWeight: '600',
    color: '#1E293B',
  },
  previewTotal: {
    borderTopWidth: 1,
    borderTopColor: '#E2E8F0',
    marginTop: 8,
    paddingTop: 12,
  },
  previewTotalLabel: {
    fontSize: 16,
    fontWeight: '700',
    color: '#1E293B',
  },
  previewTotalValue: {
    fontSize: 18,
    fontWeight: '700',
    color: '#7C3AED',
  },
  footer: {
    padding: 16,
    backgroundColor: '#FFF',
    borderTopWidth: 1,
    borderTopColor: '#E2E8F0',
  },
  submitBtn: {
    backgroundColor: '#7C3AED',
    borderRadius: 12,
    padding: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  submitText: {
    color: '#FFF',
    fontSize: 16,
    fontWeight: '700',
  },
});
