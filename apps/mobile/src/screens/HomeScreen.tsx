import React from "react";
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

export default function HomeScreen({ user, onLogout }: { user: { name: string; email: string }; onLogout: () => void }) {
  const handleSOS = () => {
    Alert.alert(
      "Emergency SOS",
      "The mobile SOS button is currently under development. Backend integration is the next step.",
      [{ text: "OK" }]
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
            Press the button if you need immediate help.
          </Text>

          <TouchableOpacity
            style={styles.sosButton}
            onPress={handleSOS}
            activeOpacity={0.85}
          >
            <Text style={styles.sosIcon}>SOS</Text>
            <Text style={styles.sosLabel}>TAP FOR HELP</Text>
          </TouchableOpacity>

          <Text style={styles.sosNote}>
            Emergency assistance will be activated after setup.
          </Text>
        </View>

        {/* Quick Actions */}
        <Text style={styles.sectionTitle}>Quick Access</Text>

        <View style={styles.actionGrid}>
          <TouchableOpacity
            style={styles.actionCard}
            onPress={() => Alert.alert("Emergency Contacts", "Contact management is coming soon.")}
          >
            <Text style={styles.actionIcon}>ðŸ‘¥</Text>
            <Text style={styles.actionTitle}>Contacts</Text>
            <Text style={styles.actionSubtitle}>
              Trusted people
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.actionCard}
            onPress={() => Alert.alert("Live Location", "GPS tracking integration is coming soon.")}
          >
            <Text style={styles.actionIcon}>ðŸ“</Text>
            <Text style={styles.actionTitle}>Location</Text>
            <Text style={styles.actionSubtitle}>
              Location sharing
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.actionCard}
            onPress={() => Alert.alert("AI Assistant", "Hindsight integration is coming soon.")}
          >
            <Text style={styles.actionIcon}>ðŸ¤–</Text>
            <Text style={styles.actionTitle}>AI Assistant</Text>
            <Text style={styles.actionSubtitle}>
              Safety guidance
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.actionCard}
            onPress={() => Alert.alert("Alert History", "Your alert history will appear here.")}
          >
            <Text style={styles.actionIcon}>ðŸ“‹</Text>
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
        <Text style={styles.footer}>
          SENTRA â€¢ Smart Emergency Navigation, Tracking
          {"\n"}and Response Assistant
        </Text>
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
    fontSize: 25,
    marginBottom: 10,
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
