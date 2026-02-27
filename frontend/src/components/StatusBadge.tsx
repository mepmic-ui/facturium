import React from 'react';
import { View, Text, StyleSheet } from 'react-native';

interface StatusBadgeProps {
  status: string;
  type?: 'devis' | 'facture';
}

const getStatusConfig = (status: string, type: string) => {
  const configs: { [key: string]: { bg: string; text: string; label: string } } = {
    BROUILLON: { bg: '#FEF3C7', text: '#D97706', label: 'Brouillon' },
    ENVOYE: { bg: '#DBEAFE', text: '#2563EB', label: 'Envoyé' },
    ACCEPTE: { bg: '#D1FAE5', text: '#059669', label: 'Accepté' },
    REFUSE: { bg: '#FEE2E2', text: '#DC2626', label: 'Refusé' },
    TRANSFORME: { bg: '#E0E7FF', text: '#4F46E5', label: 'Transformé' },
    EMISE: { bg: '#DBEAFE', text: '#2563EB', label: 'Émise' },
    PAYEE: { bg: '#D1FAE5', text: '#059669', label: 'Payée' },
    ANNULEE: { bg: '#FEE2E2', text: '#DC2626', label: 'Annulée' },
  };
  return configs[status] || { bg: '#F3F4F6', text: '#6B7280', label: status };
};

export const StatusBadge: React.FC<StatusBadgeProps> = ({ status, type = 'devis' }) => {
  const config = getStatusConfig(status, type);
  
  return (
    <View style={[styles.badge, { backgroundColor: config.bg }]}>
      <Text style={[styles.text, { color: config.text }]}>{config.label}</Text>
    </View>
  );
};

const styles = StyleSheet.create({
  badge: {
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: 12,
  },
  text: {
    fontSize: 12,
    fontWeight: '600',
  },
});
