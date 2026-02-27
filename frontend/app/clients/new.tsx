import React, { useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TextInput, TouchableOpacity, KeyboardAvoidingView, Platform, Alert, ActivityIndicator } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { createClient } from '../../src/services/api';
import { TypeClient } from '../../src/types';

export default function NewClientScreen() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [typeClient, setTypeClient] = useState<TypeClient>('B2B');
  const [form, setForm] = useState({
    raison_sociale: '',
    nom: '',
    prenom: '',
    siret: '',
    tva_intracom: '',
    adresse_ligne1: '',
    adresse_ligne2: '',
    code_postal: '',
    ville: '',
    pays: 'France',
    email: '',
    telephone: '',
  });

  const handleSubmit = async () => {
    if (typeClient === 'B2B' && !form.raison_sociale) {
      Alert.alert('Erreur', 'La raison sociale est obligatoire pour un client B2B');
      return;
    }
    if (typeClient === 'B2C' && !form.nom) {
      Alert.alert('Erreur', 'Le nom est obligatoire pour un client B2C');
      return;
    }

    setLoading(true);
    try {
      await createClient({
        type_client: typeClient,
        ...form,
      });
      router.back();
    } catch (error) {
      Alert.alert('Erreur', 'Impossible de cr\u00e9er le client');
    } finally {
      setLoading(false);
    }
  };

  const updateForm = (key: string, value: string) => {
    setForm(prev => ({ ...prev, [key]: value }));
  };

  return (
    <SafeAreaView style={styles.container} edges={['bottom']}>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        style={styles.keyboardView}
      >
        <ScrollView style={styles.scrollView} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
          {/* Type de client */}
          <Text style={styles.sectionTitle}>Type de client</Text>
          <View style={styles.typeSelector}>
            <TouchableOpacity
              style={[styles.typeBtn, typeClient === 'B2B' && styles.typeBtnActive]}
              onPress={() => setTypeClient('B2B')}
            >
              <Ionicons name="business" size={24} color={typeClient === 'B2B' ? '#FFF' : '#2563EB'} />
              <Text style={[styles.typeText, typeClient === 'B2B' && styles.typeTextActive]}>B2B</Text>
              <Text style={[styles.typeSubtext, typeClient === 'B2B' && styles.typeTextActive]}>Entreprise</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={[styles.typeBtn, typeClient === 'B2C' && styles.typeBtnActive]}
              onPress={() => setTypeClient('B2C')}
            >
              <Ionicons name="person" size={24} color={typeClient === 'B2C' ? '#FFF' : '#16A34A'} />
              <Text style={[styles.typeText, typeClient === 'B2C' && styles.typeTextActive]}>B2C</Text>
              <Text style={[styles.typeSubtext, typeClient === 'B2C' && styles.typeTextActive]}>Particulier</Text>
            </TouchableOpacity>
          </View>

          {/* Informations principales */}
          <Text style={styles.sectionTitle}>{typeClient === 'B2B' ? 'Informations entreprise' : 'Informations personnelles'}</Text>
          
          {typeClient === 'B2B' ? (
            <>
              <View style={styles.inputGroup}>
                <Text style={styles.label}>Raison sociale *</Text>
                <TextInput
                  style={styles.input}
                  value={form.raison_sociale}
                  onChangeText={(v) => updateForm('raison_sociale', v)}
                  placeholder="Nom de l'entreprise"
                  placeholderTextColor="#94A3B8"
                />
              </View>
              <View style={styles.row}>
                <View style={[styles.inputGroup, { flex: 1, marginRight: 8 }]}>
                  <Text style={styles.label}>SIRET</Text>
                  <TextInput
                    style={styles.input}
                    value={form.siret}
                    onChangeText={(v) => updateForm('siret', v)}
                    placeholder="14 chiffres"
                    placeholderTextColor="#94A3B8"
                    keyboardType="numeric"
                    maxLength={14}
                  />
                </View>
                <View style={[styles.inputGroup, { flex: 1, marginLeft: 8 }]}>
                  <Text style={styles.label}>TVA Intracom.</Text>
                  <TextInput
                    style={styles.input}
                    value={form.tva_intracom}
                    onChangeText={(v) => updateForm('tva_intracom', v)}
                    placeholder="FR12345678901"
                    placeholderTextColor="#94A3B8"
                  />
                </View>
              </View>
            </>
          ) : (
            <View style={styles.row}>
              <View style={[styles.inputGroup, { flex: 1, marginRight: 8 }]}>
                <Text style={styles.label}>Pr\u00e9nom</Text>
                <TextInput
                  style={styles.input}
                  value={form.prenom}
                  onChangeText={(v) => updateForm('prenom', v)}
                  placeholder="Pr\u00e9nom"
                  placeholderTextColor="#94A3B8"
                />
              </View>
              <View style={[styles.inputGroup, { flex: 1, marginLeft: 8 }]}>
                <Text style={styles.label}>Nom *</Text>
                <TextInput
                  style={styles.input}
                  value={form.nom}
                  onChangeText={(v) => updateForm('nom', v)}
                  placeholder="Nom"
                  placeholderTextColor="#94A3B8"
                />
              </View>
            </View>
          )}

          {/* Contact */}
          <Text style={styles.sectionTitle}>Contact</Text>
          <View style={styles.inputGroup}>
            <Text style={styles.label}>Email</Text>
            <TextInput
              style={styles.input}
              value={form.email}
              onChangeText={(v) => updateForm('email', v)}
              placeholder="email@exemple.com"
              placeholderTextColor="#94A3B8"
              keyboardType="email-address"
              autoCapitalize="none"
            />
          </View>
          <View style={styles.inputGroup}>
            <Text style={styles.label}>T\u00e9l\u00e9phone</Text>
            <TextInput
              style={styles.input}
              value={form.telephone}
              onChangeText={(v) => updateForm('telephone', v)}
              placeholder="+33 6 12 34 56 78"
              placeholderTextColor="#94A3B8"
              keyboardType="phone-pad"
            />
          </View>

          {/* Adresse */}
          <Text style={styles.sectionTitle}>Adresse</Text>
          <View style={styles.inputGroup}>
            <Text style={styles.label}>Adresse ligne 1</Text>
            <TextInput
              style={styles.input}
              value={form.adresse_ligne1}
              onChangeText={(v) => updateForm('adresse_ligne1', v)}
              placeholder="Num\u00e9ro et rue"
              placeholderTextColor="#94A3B8"
            />
          </View>
          <View style={styles.inputGroup}>
            <Text style={styles.label}>Adresse ligne 2</Text>
            <TextInput
              style={styles.input}
              value={form.adresse_ligne2}
              onChangeText={(v) => updateForm('adresse_ligne2', v)}
              placeholder="B\u00e2timent, appartement..."
              placeholderTextColor="#94A3B8"
            />
          </View>
          <View style={styles.row}>
            <View style={[styles.inputGroup, { flex: 1, marginRight: 8 }]}>
              <Text style={styles.label}>Code postal</Text>
              <TextInput
                style={styles.input}
                value={form.code_postal}
                onChangeText={(v) => updateForm('code_postal', v)}
                placeholder="75001"
                placeholderTextColor="#94A3B8"
                keyboardType="numeric"
              />
            </View>
            <View style={[styles.inputGroup, { flex: 2, marginLeft: 8 }]}>
              <Text style={styles.label}>Ville</Text>
              <TextInput
                style={styles.input}
                value={form.ville}
                onChangeText={(v) => updateForm('ville', v)}
                placeholder="Paris"
                placeholderTextColor="#94A3B8"
              />
            </View>
          </View>
          <View style={styles.inputGroup}>
            <Text style={styles.label}>Pays</Text>
            <TextInput
              style={styles.input}
              value={form.pays}
              onChangeText={(v) => updateForm('pays', v)}
              placeholder="France"
              placeholderTextColor="#94A3B8"
            />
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
                <Text style={styles.submitText}>Cr\u00e9er le client</Text>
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
  sectionTitle: {
    fontSize: 16,
    fontWeight: '700',
    color: '#1E293B',
    marginBottom: 12,
    marginTop: 8,
  },
  typeSelector: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: 16,
  },
  typeBtn: {
    flex: 1,
    backgroundColor: '#FFF',
    borderRadius: 12,
    padding: 16,
    alignItems: 'center',
    borderWidth: 2,
    borderColor: '#E2E8F0',
  },
  typeBtnActive: {
    backgroundColor: '#2563EB',
    borderColor: '#2563EB',
  },
  typeText: {
    fontSize: 16,
    fontWeight: '700',
    color: '#1E293B',
    marginTop: 8,
  },
  typeTextActive: {
    color: '#FFF',
  },
  typeSubtext: {
    fontSize: 12,
    color: '#64748B',
    marginTop: 2,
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
  row: {
    flexDirection: 'row',
  },
  footer: {
    padding: 16,
    backgroundColor: '#FFF',
    borderTopWidth: 1,
    borderTopColor: '#E2E8F0',
  },
  submitBtn: {
    backgroundColor: '#2563EB',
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
