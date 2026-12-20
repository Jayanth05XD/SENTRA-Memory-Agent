import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";

import {
  addContact,
  deleteContact,
  EmergencyContact,
  getContacts,
  updateContact,
} from "../services/contacts";

export default function ContactsScreen({
  onBack,
}: {
  onBack: () => void;
}) {
  const [contacts, setContacts] = useState<EmergencyContact[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [showForm, setShowForm] = useState(false);

  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [telegramChatId, setTelegramChatId] = useState("");

  async function loadContacts() {
    try {
      setLoading(true);
      const data = await getContacts();
      setContacts(data);
    } catch {
      Alert.alert("Error", "Unable to load emergency contacts.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadContacts();
  }, []);

  function resetForm() {
    setName("");
    setPhone("");
    setTelegramChatId("");
    setEditingId(null);
    setShowForm(false);
  }

  function startEditing(contact: EmergencyContact) {
    setName(contact.name);
    setPhone(contact.phone);
    setTelegramChatId(contact.telegram_chat_id || "");
    setEditingId(contact.id);
    setShowForm(true);
  }

  async function handleSave() {
    if (!name.trim() || !phone.trim()) {
      Alert.alert("Missing details", "Enter the contact name and phone number.");
      return;
    }

    try {
      setSaving(true);

      const contactData = {
        name: name.trim(),
        phone: phone.trim(),
        telegram_chat_id: telegramChatId.trim() || null,
      };

      if (editingId !== null) {
        const existing = contacts.find((item) => item.id === editingId);

        await updateContact(editingId, {
          ...contactData,
          is_active: existing?.is_active ?? true,
        });
      } else {
        await addContact(contactData);
      }

      const wasEditing = editingId !== null;

      resetForm();
      await loadContacts();

      Alert.alert(
        "Success",
        wasEditing
          ? "Contact updated successfully."
          : "Contact added successfully."
      );
    } catch (error: any) {
      const message =
        error?.response?.data?.detail || "Unable to save contact.";
      Alert.alert("Error", String(message));
    } finally {
      setSaving(false);
    }
  }

  function confirmDelete(contact: EmergencyContact) {
    Alert.alert(
      "Delete contact",
      `Remove ${contact.name} from your emergency contacts?`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: async () => {
            try {
              await deleteContact(contact.id);
              setContacts((current) =>
                current.filter((item) => item.id !== contact.id)
              );
            } catch {
              Alert.alert("Error", "Unable to delete this contact.");
            }
          },
        },
      ]
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <TouchableOpacity onPress={onBack}>
          <Text style={styles.back}>‹ Back</Text>
        </TouchableOpacity>
        <Text style={styles.heading}>Emergency Contacts</Text>
        <Text style={styles.subtitle}>
          People you trust in an emergency
        </Text>
      </View>

      <ScrollView contentContainerStyle={styles.content}>
        {showForm && (
          <View style={styles.form}>
            <Text style={styles.formTitle}>
              {editingId !== null ? "Edit Contact" : "Add Trusted Contact"}
            </Text>

            <TextInput
              style={styles.input}
              placeholder="Contact name"
              value={name}
              onChangeText={setName}
            />

            <TextInput
              style={styles.input}
              placeholder="Phone number"
              value={phone}
              onChangeText={setPhone}
              keyboardType="phone-pad"
            />

            <TextInput
              style={styles.input}
              placeholder="Telegram Chat ID (optional)"
              value={telegramChatId}
              onChangeText={setTelegramChatId}
            />

            <Text style={styles.hint}>
              A Telegram Chat ID is needed for Telegram emergency notifications.
            </Text>

            <TouchableOpacity
              style={styles.saveButton}
              onPress={handleSave}
              disabled={saving}
            >
              {saving ? (
                <ActivityIndicator color="#FFFFFF" />
              ) : (
                <Text style={styles.saveText}>
                  {editingId !== null ? "Update Contact" : "Save Contact"}
                </Text>
              )}
            </TouchableOpacity>

            <TouchableOpacity onPress={resetForm} style={styles.cancelButton}>
              <Text style={styles.cancelText}>Cancel</Text>
            </TouchableOpacity>
          </View>
        )}

        <TouchableOpacity
          style={styles.addButton}
          onPress={() => {
            resetForm();
            setShowForm(true);
          }}
        >
          <Text style={styles.addText}>+ Add Trusted Contact</Text>
        </TouchableOpacity>

        <Text style={styles.listTitle}>Your Trusted Contacts</Text>

        {loading ? (
          <ActivityIndicator size="large" color="#0E5145" />
        ) : contacts.length === 0 ? (
          <Text style={styles.empty}>
            No emergency contacts added yet.
          </Text>
        ) : (
          contacts.map((contact) => (
            <View key={contact.id} style={styles.contactCard}>
              <View style={styles.avatar}>
                <Text style={styles.avatarText}>
                  {contact.name.charAt(0).toUpperCase()}
                </Text>
              </View>

              <View style={styles.contactInfo}>
                <Text style={styles.contactName}>{contact.name}</Text>
                <Text style={styles.phone}>{contact.phone}</Text>
                <Text style={styles.contactStatus}>
                  {contact.is_active ? "Active" : "Inactive"}
                </Text>
              </View>

              <View style={styles.actions}>
                <TouchableOpacity onPress={() => startEditing(contact)}>
                  <Text style={styles.edit}>Edit</Text>
                </TouchableOpacity>
                <TouchableOpacity onPress={() => confirmDelete(contact)}>
                  <Text style={styles.delete}>Delete</Text>
                </TouchableOpacity>
              </View>
            </View>
          ))
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F5F8F7",
  },
  header: {
    backgroundColor: "#FFFFFF",
    padding: 22,
    paddingTop: 35,
  },
  back: {
    color: "#0E5145",
    fontSize: 16,
    fontWeight: "700",
    marginBottom: 15,
  },
  heading: {
    fontSize: 24,
    fontWeight: "900",
    color: "#0E5145",
  },
  subtitle: {
    color: "#71817D",
    marginTop: 5,
  },
  content: {
    padding: 18,
    paddingBottom: 35,
  },
  addButton: {
    backgroundColor: "#0E5145",
    padding: 16,
    borderRadius: 12,
    alignItems: "center",
    marginBottom: 25,
  },
  addText: {
    color: "#FFFFFF",
    fontWeight: "800",
    fontSize: 15,
  },
  listTitle: {
    fontSize: 18,
    fontWeight: "800",
    color: "#173D35",
    marginBottom: 15,
  },
  contactCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 14,
    padding: 15,
    marginBottom: 12,
    flexDirection: "row",
    alignItems: "center",
  },
  avatar: {
    width: 43,
    height: 43,
    borderRadius: 22,
    backgroundColor: "#E2EFEB",
    alignItems: "center",
    justifyContent: "center",
    marginRight: 12,
  },
  avatarText: {
    color: "#0E5145",
    fontSize: 18,
    fontWeight: "800",
  },
  contactInfo: {
    flex: 1,
  },
  contactName: {
    fontWeight: "800",
    fontSize: 15,
    color: "#173D35",
  },
  phone: {
    color: "#71817D",
    marginTop: 4,
  },
  contactStatus: {
    color: "#20A56B",
    fontSize: 11,
    marginTop: 4,
  },
  actions: {
    gap: 12,
    alignItems: "flex-end",
  },
  edit: {
    color: "#0E5145",
    fontWeight: "700",
  },
  delete: {
    color: "#D92D3E",
    fontWeight: "700",
  },
  empty: {
    textAlign: "center",
    color: "#89958F",
    padding: 25,
  },
  form: {
    backgroundColor: "#FFFFFF",
    borderRadius: 15,
    padding: 18,
    marginBottom: 20,
  },
  formTitle: {
    fontSize: 18,
    fontWeight: "800",
    color: "#0E5145",
    marginBottom: 15,
  },
  input: {
    backgroundColor: "#F5F8F7",
    borderRadius: 9,
    padding: 13,
    marginBottom: 12,
    fontSize: 14,
  },
  hint: {
    color: "#71817D",
    fontSize: 11,
    marginBottom: 15,
  },
  saveButton: {
    backgroundColor: "#0E5145",
    padding: 14,
    borderRadius: 9,
    alignItems: "center",
  },
  saveText: {
    color: "#FFFFFF",
    fontWeight: "800",
  },
  cancelButton: {
    padding: 12,
    alignItems: "center",
  },
  cancelText: {
    color: "#71817D",
    fontWeight: "700",
  },
});
