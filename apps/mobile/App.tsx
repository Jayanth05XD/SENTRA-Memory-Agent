import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  SafeAreaView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import * as SecureStore from "expo-secure-store";

import AuthScreen from "./src/screens/AuthScreen";
import HomeScreen from "./src/screens/HomeScreen";
import {
  getCurrentUser,
  logoutUser,
  User,
} from "./src/services/api";

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [connectionError, setConnectionError] = useState(false);

  useEffect(() => {
    restoreSession();
  }, []);

  async function restoreSession() {
    try {
      const token = await SecureStore.getItemAsync("sentra_access_token");

      if (!token) {
        setUser(null);
        return;
      }

      const currentUser = await getCurrentUser();
      setUser(currentUser);
      setConnectionError(false);
    } catch (error: any) {
      if (error?.response?.status === 401) {
        await logoutUser();
        setUser(null);
      } else {
        setConnectionError(true);
      }
    } finally {
      setLoading(false);
    }
  }

  async function handleLogout() {
    await logoutUser();
    setUser(null);
  }

  if (loading) {
    return (
      <SafeAreaView style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#0E5145" />
        <Text style={styles.loadingText}>Loading SENTRA...</Text>
      </SafeAreaView>
    );
  }

  if (connectionError) {
    return (
      <SafeAreaView style={styles.loadingContainer}>
        <Text style={styles.errorTitle}>Unable to connect</Text>
        <Text style={styles.errorText}>
          Please check that the SENTRA backend is running and your phone is
          connected to the same Wi-Fi network.
        </Text>
        <TouchableOpacity style={styles.retryButton} onPress={restoreSession}>
          <Text style={styles.retryText}>Try Again</Text>
        </TouchableOpacity>
      </SafeAreaView>
    );
  }

  if (!user) {
    return (
      <AuthScreen
        onAuthenticated={(authenticatedUser) => setUser(authenticatedUser)}
      />
    );
  }

  return <HomeScreen user={user} onLogout={handleLogout} />;
}

const styles = StyleSheet.create({
  loadingContainer: {
    flex: 1,
    backgroundColor: "#F5F8F7",
    justifyContent: "center",
    alignItems: "center",
    padding: 25,
  },
  loadingText: {
    marginTop: 15,
    color: "#0E5145",
    fontSize: 15,
  },
  errorTitle: {
    fontSize: 21,
    fontWeight: "800",
    color: "#D92D3E",
    marginBottom: 12,
  },
  errorText: {
    fontSize: 14,
    color: "#607A70",
    textAlign: "center",
    lineHeight: 22,
  },
  retryButton: {
    backgroundColor: "#0E5145",
    paddingHorizontal: 30,
    paddingVertical: 13,
    borderRadius: 10,
    marginTop: 22,
  },
  retryText: {
    color: "#FFFFFF",
    fontWeight: "700",
  },
});
