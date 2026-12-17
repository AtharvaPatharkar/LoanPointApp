import React, { useState } from 'react';
import { View, Text, TextInput, TouchableOpacity, StyleSheet } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors } from '../../theme/colors';
import { DocumentItem } from '../../types';

interface OtherDocumentUploadCardProps {
  onUpload: (docName: string) => void;
  otherDocs?: DocumentItem[];
  onView?: (doc: DocumentItem) => void;
  onReupload?: (doc: DocumentItem) => void;
  onRemove?: (doc: DocumentItem) => void;
}

export const OtherDocumentUploadCard: React.FC<OtherDocumentUploadCardProps> = ({
  onUpload,
  otherDocs = [],
  onView,
  onReupload,
  onRemove,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [docName, setDocName] = useState('');
  const [removedKeys, setRemovedKeys] = useState<Record<string, boolean>>({});

  const visibleDocs = otherDocs.filter((d) => !removedKeys[d.id || d.docKey || d.name]);

  return (
    <View style={styles.container}>
      {visibleDocs.map((doc) => (
        <View key={doc.id || doc.docKey || doc.name} style={styles.uploadedRow}>
          <View style={styles.uploadedInfo}>
            <Ionicons name="document-text-outline" size={18} color={colors.primary} />
            <Text style={styles.uploadedName} numberOfLines={1}>
              {doc.name}
            </Text>
          </View>
          <View style={styles.actionsRow}>
            {onView && (
              <TouchableOpacity
                style={styles.viewBtn}
                onPress={() => onView(doc)}
                activeOpacity={0.8}
              >
                <Ionicons name="eye-outline" size={14} color={colors.primary} />
                <Text style={styles.viewBtnText}>View</Text>
              </TouchableOpacity>
            )}
            {onReupload && (
              <TouchableOpacity
                style={styles.reuploadBtn}
                onPress={() => onReupload(doc)}
                activeOpacity={0.8}
              >
                <Ionicons name="refresh-outline" size={14} color="#0369a1" />
                <Text style={styles.reuploadBtnText}>Re-upload</Text>
              </TouchableOpacity>
            )}
            {onRemove && (
              <TouchableOpacity
                style={styles.removeBtn}
                onPress={() => {
                  const key = doc.id || doc.docKey || doc.name;
                  setRemovedKeys((prev) => ({ ...prev, [key]: true }));
                  onRemove(doc);
                }}
                activeOpacity={0.8}
              >
                <Ionicons name="trash-outline" size={14} color="#dc2626" />
                <Text style={styles.removeBtnText}>Remove</Text>
              </TouchableOpacity>
            )}
          </View>
        </View>
      ))}
      {!isOpen ? (
        <TouchableOpacity
          style={styles.addBtn}
          onPress={() => setIsOpen(true)}
          activeOpacity={0.85}
        >
          <Ionicons name="add-circle-outline" size={18} color={colors.primary} />
          <Text style={styles.addBtnText}>Add Other Document</Text>
        </TouchableOpacity>
      ) : (
        <View style={styles.card}>
          <View style={styles.headerRow}>
            <Text style={styles.title}>Other Document</Text>
            <TouchableOpacity onPress={() => { setIsOpen(false); setDocName(''); }}>
              <Ionicons name="close-circle-outline" size={20} color="#64748b" />
            </TouchableOpacity>
          </View>
          <TextInput
            style={styles.input}
            value={docName}
            onChangeText={setDocName}
            placeholder="Enter document name (e.g., Rent Agreement)"
            placeholderTextColor="#94a3b8"
          />
          <TouchableOpacity
            style={[styles.uploadBtn, !docName.trim() && styles.uploadBtnDisabled]}
            disabled={!docName.trim()}
            onPress={() => {
              const trimmed = docName.trim();
              if (!trimmed) return;
              onUpload(trimmed);
              setDocName('');
              setIsOpen(false);
            }}
            activeOpacity={0.85}
          >
            <Ionicons name="cloud-upload-outline" size={16} color="#ffffff" />
            <Text style={styles.uploadBtnText}>Upload Document</Text>
          </TouchableOpacity>
        </View>
      )}
    </View>
  );
};

const styles = StyleSheet.create({
  container: { marginTop: 8, marginBottom: 4, gap: 8 },
  uploadedRow: {
    flexDirection: 'column',
    alignItems: 'stretch',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    backgroundColor: '#f8fafc',
  },
  uploadedInfo: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  uploadedName: { fontSize: 13, fontWeight: '600', color: '#0f172a', flex: 1 },
  actionsRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', gap: 8 },
  viewBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 6,
    borderRadius: 6,
    backgroundColor: '#eff6ff',
  },
  viewBtnText: { fontSize: 11, fontWeight: '600', color: colors.primary },
  reuploadBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 6,
    borderRadius: 6,
    backgroundColor: '#e0f2fe',
  },
  reuploadBtnText: { fontSize: 11, fontWeight: '600', color: '#0369a1' },
  removeBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 6,
    borderRadius: 6,
    backgroundColor: '#fee2e2',
  },
  removeBtnText: { fontSize: 11, fontWeight: '600', color: '#dc2626' },
  addBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    paddingVertical: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: colors.primary,
    backgroundColor: '#f8fafc',
  },
  addBtnText: { fontSize: 13, fontWeight: '600', color: colors.primary },
  card: {
    padding: 12,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: '#e2e8f0',
    backgroundColor: '#ffffff',
    gap: 10,
  },
  headerRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  title: { fontSize: 13, fontWeight: '600', color: '#0f172a' },
  input: {
    borderWidth: 1,
    borderColor: '#cbd5e1',
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontSize: 13,
    color: '#0f172a',
    backgroundColor: '#f8fafc',
  },
  uploadBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    backgroundColor: colors.primary,
    paddingVertical: 10,
    borderRadius: 8,
  },
  uploadBtnDisabled: { opacity: 0.5 },
  uploadBtnText: { color: '#ffffff', fontSize: 13, fontWeight: '600' },
});
