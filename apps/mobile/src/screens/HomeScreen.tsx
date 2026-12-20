import React, { useRef, useState } from "react";
import * as Location from "expo-location";
import {
  createSOSAlert,
  updateSOSLocation,
  stopSOSAlert,
} from "../services/alerts";
import {
  Alert,
  SafeAreaView,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";

import ContactsScreen from "./ContactsScreen";
import LocationScreen from "./LocationScreen";

export default function HomeScreen({ user, onLogout }: { user: { name: string; email: string }; onLogout: () => void }) {
  const [showContacts, setShowContacts] = useState(false);
  const [showLocation, setShowLocation] = useState(false);
  const [sosLoading, setSosLoading] = useState(false);
  const [activeAlertId, setActiveAlertId] = useState<string | null>(null);
  const locationSubscription = useRef<Location.LocationSubscription | null>(null);

  if (showLocation) {
    return <LocationScreen onBack={() => setShowLocation(false)} />;
  }
  if (showContacts) {
    return <ContactsScreen onBack={() => setShowContacts(false)} />;
  }
  const handleSOS = () => {
    if (sosLoading || activeAlertId) return;

    Alert.alert(
      "Emergency SOS",
      "Send an emergency alert to your registered Telegram emergency contacts?",
      [
        { text: "CANCEL", style: "cancel" },
        {
          text: "SEND SOS",
          style: "destructive",
          onPress: async () => {
            setSosLoading(true);

            try {
              let location: { lat: number; lon: number } | null = null;

              const permission =
                await Location.requestForegroundPermissionsAsync();

              if (permission.granted &&
                  await Location.hasServicesEnabledAsync()) {
                const position = await Location.getCurrentPositionAsync({
                  accuracy: Location.Accuracy.High,
                });

                location = {
                  lat: position.coords.latitude,
                  lon: position.coords.longitude,
                };
              }

              const id =
                `sos-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;

              const result = await createSOSAlert(id, user.name, location);

              setActiveAlertId(id);

              if (permission.granted) {
                try {
                  locationSubscription.current =
                    await Location.watchPositionAsync(
                      {
                        accuracy: Location.Accuracy.High,
                        timeInterval: 5000,
                        distanceInterval: 5,
                      },
                      async (position) => {
                        try {
                          await updateSOSLocation(id, {
                            lat: position.coords.latitude,
                            lon: position.coords.longitude,
                          });
                        } catch {
                          console.warn("SENTRA location update failed.");
                        }
                      }
                    );
                } catch {
                  console.warn("SENTRA live GPS tracking could not start.");
                }
              }

              Alert.alert(
                result.dry_run ? "SOS Recorded - Test Mode" : "SOS Alert Sent",
                result.dry_run
                  ? "The backend recorded your alert. Telegram delivery is disabled. Live GPS tracking is active while the app remains open."
                  : `${result.delivered} of ${result.contacts} Telegram contacts received the alert. Live GPS tracking is active while the app remains open.`
              );
            } catch (error: any) {
              Alert.alert(
                "SOS Error",
                error?.response?.data?.detail ||
                  "Unable to send the alert. Call 112 if you need immediate assistance."
              );
            } finally {
              setSosLoading(false);
            }
          },
        },
      ]
    );
  };

  const handleStopSOS = () => {
    if (!activeAlertId || sosLoading) return;

    Alert.alert(
      "Stop Emergency SOS?",
      "This will stop the active alert and live location updates.",
      [
        { text: "KEEP ACTIVE", style: "cancel" },
        {
          text: "STOP SOS",
          style: "destructive",
          onPress: async () => {
            setSosLoading(true);

            try {
              await stopSOSAlert(activeAlertId);

              locationSubscription.current?.remove();
              locationSubscription.current = null;

              setActiveAlertId(null);

              Alert.alert(
                "SOS Stopped",
                "Your emergency alert has been stopped."
              );
            } catch (error: any) {
              Alert.alert(
                "Unable to Stop SOS",
                error?.response?.data?.detail ||
                  "The alert could not be stopped. Please try again."
              );
            } finally {
              setSosLoading(false);
            }
          },
        },
      ]
    );
  };

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" />


      <ScrollView showsVerticalScrollIndicator={false}>
        {/* Header */}
        <View style={styles.header}>
          <View>
            <Text style={styles.logo}>SENTRA</Text>
            <Text style={styles.tagline}>
              Your safety, our priority.
            </Text>
          </View>

          <TouchableOpacity style={styles.profile} onPress={onLogout}>
            <Text style={styles.profileText}>{user.name.charAt(0).toUpperCase()}</Text>
          </TouchableOpacity>
        </View>

        {/* Safety Status */}
        <View style={styles.statusCard}>
          <View style={styles.statusDot} />
          <View>
            <Text style={styles.statusTitle}>You are in control</Text>
            <Text style={styles.statusSubtitle}>
              Your safety assistant is ready.
            </Text>
          </View>
        </View>

        {/* SOS Section */}
        <View style={styles.sosSection}>
          <Text style={styles.sectionTitle}>Emergency Assistance</Text>
          <Text style={styles.sectionDescription}>
            Press the button to alert your registered emergency contacts.
          </Text>

          <TouchableOpacity
            style={styles.sosButton}
            onPress={activeAlertId ? handleStopSOS : handleSOS}
            activeOpacity={0.85}
            disabled={sosLoading}
          >
            <Text style={styles.sosIcon}>
              {activeAlertId ? "STOP" : "SOS"}
            </Text>
            <Text style={styles.sosLabel}>
              {sosLoading
                ? "PLEASE WAIT..."
                : activeAlertId
                  ? "STOP SOS"
                  : "TAP FOR HELP"}
            </Text>
          </TouchableOpacity>

          <Text style={styles.sosNote}>
            {activeAlertId ? "Emergency alert active. GPS tracking is running while the app remains open." : "Confirmation is required before an SOS alert is sent."}
          </Text>
        </View>

        {/* Quick Actions */}
        <Text style={styles.sectionTitle}>Quick Access</Text>

        <View style={styles.actionGrid}>
          <TouchableOpacity
            style={styles.actionCard}
            onPress={() => setShowContacts(true)}
          >
            <Text style={styles.actionIcon}>USERS</Text>
            <Text style={styles.actionTitle}>Contacts</Text>
            <Text style={styles.actionSubtitle}>
              Trusted people
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.actionCard}
            onPress={() => setShowLocation(true)}
          >
            <Text style={styles.actionIcon}>GPS</Text>
            <Text style={styles.actionTitle}>Location</Text>
            <Text style={styles.actionSubtitle}>
              Location sharing
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.actionCard}
            onPress={() => Alert.alert("AI Assistant", "Hindsight integration is coming soon.")}
          >
            <Text style={styles.actionIcon}>AI</Text>
            <Text style={styles.actionTitle}>AI Assistant</Text>
            <Text style={styles.actionSubtitle}>
              Safety guidance
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.actionCard}
            onPress={() => Alert.alert("Alert History", "Your alert history will appear here.")}
          >
            <Text style={styles.actionIcon}>LOG</Text>
            <Text style={styles.actionTitle}>History</Text>
            <Text style={styles.actionSubtitle}>
              Previous alerts
            </Text>
          </TouchableOpacity>
        </View>

        {/* Emergency Information */}
        <View style={styles.emergencyCard}>
          <Text style={styles.emergencyTitle}>
            Need immediate assistance?
          </Text>
          <Text style={styles.emergencyDescription}>
            In India, call 112 for emergency services.
          </Text>
          <Text style={styles.emergencyNumber}>112</Text>
        </View>

        {/* Footer */}
        <Text style={styles.footer}>SENTRA | Smart Emergency Navigation, Tracking{"\n"}and Response Assistant</Text>
      </ScrollView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F5F8F7",
  },

  header: {
    backgroundColor: "#FFFFFF",
    paddingHorizontal: 24,
    paddingVertical: 22,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },

  logo: {
    fontSize: 27,
    fontWeight: "900",
    color: "#0E5145",
    letterSpacing: 3,
  },

  tagline: {
    fontSize: 12,
    color: "#71817D",
    marginTop: 3,
  },

  profile: {
    width: 43,
    height: 43,
    borderRadius: 25,
    backgroundColor: "#E2EFEB",
    justifyContent: "center",
    alignItems: "center",
  },

  profileText: {
    fontSize: 19,
    fontWeight: "bold",
    color: "#0E5145",
  },

  statusCard: {
    margin: 20,
    padding: 17,
    backgroundColor: "#E8F4EF",
    borderRadius: 14,
    flexDirection: "row",
    alignItems: "center",
  },

  statusDot: {
    width: 11,
    height: 11,
    borderRadius: 10,
    backgroundColor: "#20A56B",
    marginRight: 13,
  },

  statusTitle: {
    fontSize: 15,
    fontWeight: "700",
    color: "#145C45",
  },

  statusSubtitle: {
    fontSize: 12,
    color: "#607A70",
    marginTop: 4,
  },

  sosSection: {
    alignItems: "center",
    paddingHorizontal: 20,
    paddingBottom: 28,
  },

  sectionTitle: {
    fontSize: 19,
    fontWeight: "800",
    color: "#173D35",
    marginHorizontal: 20,
    marginBottom: 7,
  },

  sectionDescription: {
    fontSize: 13,
    color: "#788783",
    marginBottom: 24,
  },

  sosButton: {
    width: 190,
    height: 190,
    borderRadius: 100,
    backgroundColor: "#D92D3E",
    borderWidth: 10,
    borderColor: "#F8DADD",
    justifyContent: "center",
    alignItems: "center",
    elevation: 8,
  },

  sosIcon: {
    fontSize: 43,
    fontWeight: "900",
    color: "#FFFFFF",
    letterSpacing: 3,
  },

  sosLabel: {
    fontSize: 11,
    fontWeight: "800",
    color: "#FFFFFF",
    letterSpacing: 1.5,
    marginTop: 5,
  },

  sosNote: {
    fontSize: 11,
    color: "#87938F",
    marginTop: 16,
  },

  actionGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    paddingHorizontal: 14,
    marginTop: 15,
  },

  actionCard: {
    width: "46%",
    backgroundColor: "#FFFFFF",
    margin: "2%",
    padding: 17,
    borderRadius: 15,
    minHeight: 125,
    elevation: 2,
  },

  actionIcon: {
    fontSize: 17,
    fontWeight: "900",
    color: "#0E5145",
    marginBottom: 12,
    letterSpacing: 1,
  },

  actionTitle: {
    fontSize: 15,
    fontWeight: "700",
    color: "#174B40",
  },

  actionSubtitle: {
    fontSize: 11,
    color: "#89958F",
    marginTop: 5,
  },

  emergencyCard: {
    backgroundColor: "#FFF0F0",
    margin: 20,
    padding: 19,
    borderRadius: 15,
    alignItems: "center",
  },

  emergencyTitle: {
    fontSize: 15,
    fontWeight: "800",
    color: "#9E2631",
  },

  emergencyDescription: {
    fontSize: 12,
    color: "#865A5D",
    marginTop: 7,
  },

  emergencyNumber: {
    fontSize: 30,
    fontWeight: "900",
    color: "#D92D3E",
    marginTop: 8,
  },

  footer: {
    textAlign: "center",
    fontSize: 10,
    color: "#9AA7A2",
    lineHeight: 17,
    marginBottom: 25,
  },
});
