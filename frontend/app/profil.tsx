import React, { useState } from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity, TextInput, Alert, ActivityIndicator, Linking } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useAuth } from '../src/context/AuthContext';
import { updateEntreprise } from '../src/services/api';

export default function ProfilScreen() {
  const router = useRouter();
  const { user, logout, updateUser } = useAuth();
  const [editing, setEditing] = useState(false);
  const [loading, setLoading] = useState(false);
  const [form, setForm] = useState({
    entreprise_nom: user?.entreprise_nom || '',
    entreprise_siret: user?.entreprise_siret || '',
    entreprise_adresse: user?.entreprise_adresse || '',
    entreprise_ville: user?.entreprise_ville || '',
    entreprise_code_postal: user?.entreprise_code_postal || '',
    entreprise_tva: user?.entreprise_tva || '',
  });

  const handleSave = async () => {
    setLoading(true);
    try {
      const updated = await updateEntreprise(form);
      updateUser(updated);
      setEditing(false);
      Alert.alert('Succès', 'Informations mises à jour');
    } catch (error) {
      Alert.alert('Erreur', 'Impossible de mettre à jour');
    } finally {
      setLoading(false);
    }
  };

  const handleLogout = async () => {
    Alert.alert('Déconnexion', 'Êtes-vous sûr ?', [
      { text: 'Annuler', style: 'cancel' },
      { text: 'Se déconnecter', style: 'destructive', onPress: async () => {
        await logout();
        router.replace('/login');
      }}
    ]);
  };

  if (!user) {
    return (
      <SafeAreaView style={styles.container} edges={['bottom']}>
        <View style={styles.notLoggedIn}>
          <Ionicons name="person-circle-outline" size={80} color="#CBD5E1" />
          <Text style={styles.notLoggedInTitle}>Non connecté</Text>
          <Text style={styles.notLoggedInText}>Connectez-vous pour accéder à votre profil</Text>
          <TouchableOpacity style={styles.loginBtn} onPress={() => router.push('/login')}>
            <Text style={styles.loginBtnText}>Se connecter</Text>
          </TouchableOpacity>
          <TouchableOpacity style={styles.downloadActionBtn} onPress={() => router.push('/download')}>
            <Ionicons name="phone-portrait-outline" size={20} color="#2563EB" />
            <Text style={styles.downloadActionText}>Télécharger sur mobile</Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={styles.container} edges={['bottom']}>
      <ScrollView style={styles.scrollView} contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        {/* User Card */}
        <View style={styles.userCard}>
          <View style={styles.avatar}>
            {user.picture ? (
              <Text style={styles.avatarText}>{user.name?.[0]?.toUpperCase() || user.email[0].toUpperCase()}</Text>
            ) : (
              <Ionicons name="person" size={32} color="#2563EB" />
            )}
          </View>
          <Text style={styles.userName}>{user.name || 'Utilisateur'}</Text>
          <Text style={styles.userEmail}>{user.email}</Text>
        </View>

        {/* Entreprise Info */}
        <View style={styles.section}>
          <View style={styles.sectionHeader}>
            <Text style={styles.sectionTitle}>Informations entreprise</Text>
            {!editing && (
              <TouchableOpacity onPress={() => setEditing(true)}>
                <Ionicons name="create-outline" size={22} color="#2563EB" />
              </TouchableOpacity>
            )}
          </View>

          {editing ? (
            <View style={styles.editForm}>
              <View style={styles.inputGroup}>
                <Text style={styles.label}>Nom de l'entreprise</Text>
                <TextInput style={styles.input} value={form.entreprise_nom} onChangeText={(v) => setForm({...form, entreprise_nom: v})} placeholder="Ma Société SAS" placeholderTextColor="#94A3B8" />
              </View>
              <View style={styles.inputGroup}>
                <Text style={styles.label}>SIRET</Text>
                <TextInput style={styles.input} value={form.entreprise_siret} onChangeText={(v) => setForm({...form, entreprise_siret: v})} placeholder="12345678901234" placeholderTextColor="#94A3B8" keyboardType="numeric" maxLength={14} />
              </View>
              <View style={styles.inputGroup}>
                <Text style={styles.label}>N° TVA Intracommunautaire</Text>
                <TextInput style={styles.input} value={form.entreprise_tva} onChangeText={(v) => setForm({...form, entreprise_tva: v})} placeholder="FR12345678901" placeholderTextColor="#94A3B8" />
              </View>
              <View style={styles.inputGroup}>
                <Text style={styles.label}>Adresse</Text>
                <TextInput style={styles.input} value={form.entreprise_adresse} onChangeText={(v) => setForm({...form, entreprise_adresse: v})} placeholder="123 rue Example" placeholderTextColor="#94A3B8" />
              </View>
              <View style={styles.row}>
                <View style={[styles.inputGroup, { flex: 1, marginRight: 8 }]}>
                  <Text style={styles.label}>Code postal</Text>
                  <TextInput style={styles.input} value={form.entreprise_code_postal} onChangeText={(v) => setForm({...form, entreprise_code_postal: v})} placeholder="75001" placeholderTextColor="#94A3B8" keyboardType="numeric" />
                </View>
                <View style={[styles.inputGroup, { flex: 2 }]}>
                  <Text style={styles.label}>Ville</Text>
                  <TextInput style={styles.input} value={form.entreprise_ville} onChangeText={(v) => setForm({...form, entreprise_ville: v})} placeholder="Paris" placeholderTextColor="#94A3B8" />
                </View>
              </View>
              <View style={styles.editActions}>
                <TouchableOpacity style={styles.cancelBtn} onPress={() => setEditing(false)}>
                  <Text style={styles.cancelBtnText}>Annuler</Text>
                </TouchableOpacity>
                <TouchableOpacity style={styles.saveBtn} onPress={handleSave} disabled={loading}>
                  {loading ? <ActivityIndicator color="#FFF" size="small" /> : <Text style={styles.saveBtnText}>Enregistrer</Text>}
                </TouchableOpacity>
              </View>
            </View>
          ) : (
            <View style={styles.infoList}>
              <InfoRow label="Entreprise" value={user.entreprise_nom || 'Non renseigné'} />
              <InfoRow label="SIRET" value={user.entreprise_siret || 'Non renseigné'} />
              <InfoRow label="TVA" value={user.entreprise_tva || 'Non renseigné'} />
              <InfoRow label="Adresse" value={user.entreprise_adresse || 'Non renseignée'} />
              <InfoRow label="Ville" value={user.entreprise_ville ? `${user.entreprise_code_postal} ${user.entreprise_ville}` : 'Non renseignée'} />
            </View>
          )}
        </View>

        {/* Actions */}
        <View style={styles.section}>
          <Text style={styles.sectionTitle}>Actions</Text>
          <TouchableOpacity style={styles.actionItem} onPress={() => router.push('/export')}>
            <Ionicons name="download-outline" size={22} color="#16A34A" />
            <Text style={styles.actionText}>Export comptable (FEC / CSV)</Text>
            <Ionicons name="chevron-forward" size={20} color="#CBD5E1" />
          </TouchableOpacity>
          <TouchableOpacity style={styles.actionItem} onPress={() => router.push('/download')}>
            <Ionicons name="phone-portrait-outline" size={22} color="#2563EB" />
            <Text style={styles.actionText}>Télécharger sur mobile</Text>
            <Ionicons name="chevron-forward" size={20} color="#CBD5E1" />
          </TouchableOpacity>
          <TouchableOpacity style={[styles.actionItem, styles.logoutItem]} onPress={handleLogout}>
            <Ionicons name="log-out-outline" size={22} color="#DC2626" />
            <Text style={[styles.actionText, { color: '#DC2626' }]}>Se déconnecter</Text>
          </TouchableOpacity>
        </View>

        {/* Version */}
        <Text style={styles.version}>FACTURIUM v2.0.0</Text>
      </ScrollView>
    </SafeAreaView>
  );
}

const InfoRow = ({ label, value }: { label: string; value: string }) => (
  <View style={styles.infoRow}>
    <Text style={styles.infoLabel}>{label}</Text>
    <Text style={styles.infoValue}>{value}</Text>
  </View>
);

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F8FAFC' },
  scrollView: { flex: 1 },
  content: { padding: 16, paddingBottom: 32 },
  notLoggedIn: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 32 },
  notLoggedInTitle: { fontSize: 20, fontWeight: '700', color: '#1E293B', marginTop: 16 },
  notLoggedInText: { fontSize: 14, color: '#64748B', textAlign: 'center', marginTop: 8, marginBottom: 24 },
  loginBtn: { backgroundColor: '#2563EB', paddingHorizontal: 32, paddingVertical: 14, borderRadius: 12 },
  loginBtnText: { color: '#FFF', fontSize: 16, fontWeight: '700' },
  downloadActionBtn: { flexDirection: 'row', alignItems: 'center', marginTop: 16, gap: 8, backgroundColor: '#EFF6FF', paddingHorizontal: 20, paddingVertical: 12, borderRadius: 12 },
  downloadActionText: { color: '#2563EB', fontSize: 14, fontWeight: '600' },
  userCard: { backgroundColor: '#2563EB', borderRadius: 20, padding: 24, alignItems: 'center', marginBottom: 20 },
  avatar: { width: 80, height: 80, borderRadius: 40, backgroundColor: '#FFF', justifyContent: 'center', alignItems: 'center', marginBottom: 12 },
  avatarText: { fontSize: 32, fontWeight: '700', color: '#2563EB' },
  userName: { fontSize: 22, fontWeight: '700', color: '#FFF' },
  userEmail: { fontSize: 14, color: 'rgba(255,255,255,0.8)', marginTop: 4 },
  section: { backgroundColor: '#FFF', borderRadius: 16, padding: 16, marginBottom: 16 },
  sectionHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 16 },
  sectionTitle: { fontSize: 16, fontWeight: '700', color: '#1E293B' },
  infoList: {},
  infoRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: '#F1F5F9' },
  infoLabel: { fontSize: 14, color: '#64748B' },
  infoValue: { fontSize: 14, fontWeight: '500', color: '#1E293B' },
  editForm: {},
  inputGroup: { marginBottom: 12 },
  label: { fontSize: 13, fontWeight: '600', color: '#475569', marginBottom: 6 },
  input: { backgroundColor: '#F8FAFC', borderRadius: 10, padding: 12, fontSize: 15, color: '#1E293B', borderWidth: 1, borderColor: '#E2E8F0' },
  row: { flexDirection: 'row' },
  editActions: { flexDirection: 'row', gap: 12, marginTop: 8 },
  cancelBtn: { flex: 1, backgroundColor: '#F1F5F9', borderRadius: 10, padding: 14, alignItems: 'center' },
  cancelBtnText: { color: '#64748B', fontWeight: '600' },
  saveBtn: { flex: 1, backgroundColor: '#2563EB', borderRadius: 10, padding: 14, alignItems: 'center' },
  saveBtnText: { color: '#FFF', fontWeight: '600' },
  actionItem: { flexDirection: 'row', alignItems: 'center', paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: '#F1F5F9', gap: 12 },
  actionText: { flex: 1, fontSize: 15, color: '#1E293B' },
  logoutItem: { borderBottomWidth: 0, marginTop: 8 },
  version: { textAlign: 'center', color: '#94A3B8', fontSize: 12, marginTop: 16 },
});
