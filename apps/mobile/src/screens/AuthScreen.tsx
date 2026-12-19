import React, { useState } from "react";
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import axios from "axios";
import { loginUser, registerUser, User } from "../services/api";

interface Props {
  onAuthenticated: (user: User) => void;
}

export default function AuthScreen({ onAuthenticated }: Props) {
  const [isRegister, setIsRegister] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async () => {
    if (!email.trim() || !password) {
      Alert.alert("Missing details", "Enter your email and password.");
      return;
    }

    if (isRegister && !name.trim()) {
      Alert.alert("Missing details", "Enter your name.");
      return;
    }

    setLoading(true);

    try {
      if (isRegister) {
        await registerUser(name.trim(), email.trim(), password);
        Alert.alert("Account created", "Please log in with your new account.");
        setIsRegister(false);
        setPassword("");
      } else {
        const user = await loginUser(email.trim(), password);
        onAuthenticated(user);
      }
    } catch (error) {
      let message = "Something went wrong. Please try again.";

      if (axios.isAxiosError(error)) {
        const detail = error.response?.data?.detail;
        message = typeof detail === "string"
          ? detail
          : error.message === "Network Error"
            ? "Cannot reach SENTRA server. Check your Wi-Fi connection."
            : message;
      }

      Alert.alert("SENTRA", message);
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <View style={styles.card}>
        <Text style={styles.logo}>SENTRA</Text>
        <Text style={styles.tagline}>Your safety, our priority.</Text>

        <Text style={styles.heading}>
          {isRegister ? "Create your account" : "Welcome back"}
        </Text>

        <Text style={styles.description}>
          {isRegister
            ? "Create an account to get started."
            : "Sign in to access your safety assistant."}
        </Text>

        {isRegister && (
          <TextInput
            style={styles.input}
            placeholder="Full name"
            value={name}
            onChangeText={setName}
            autoCapitalize="words"
            maxLength={60}
          />
        )}

        <TextInput
          style={styles.input}
          placeholder="Email address"
          value={email}
          onChangeText={setEmail}
          keyboardType="email-address"
          autoCapitalize="none"
          autoCorrect={false}
        />

        <TextInput
          style={styles.input}
          placeholder="Password"
          value={password}
          onChangeText={setPassword}
          secureTextEntry
          maxLength={128}
        />

        <TouchableOpacity
          style={[styles.button, loading && styles.disabled]}
          onPress={handleSubmit}
          disabled={loading}
        >
          {loading ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <Text style={styles.buttonText}>
              {isRegister ? "CREATE ACCOUNT" : "LOGIN"}
            </Text>
          )}
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.switchButton}
          onPress={() => setIsRegister(!isRegister)}
          disabled={loading}
        >
          <Text style={styles.switchText}>
            {isRegister
              ? "Already have an account? Login"
              : "New to SENTRA? Create an account"}
          </Text>
        </TouchableOpacity>

        <Text style={styles.footer}>
          Smart Emergency Navigation, Tracking and Response Assistant
        </Text>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F5F8F7",
    justifyContent: "center",
    padding: 22,
  },
  card: {
    backgroundColor: "#FFFFFF",
    borderRadius: 20,
    padding: 25,
    elevation: 3,
  },
  logo: {
    fontSize: 30,
    fontWeight: "900",
    color: "#0E5145",
    letterSpacing: 4,
    textAlign: "center",
  },
  tagline: {
    textAlign: "center",
    color: "#71817D",
    marginTop: 5,
    marginBottom: 35,
  },
  heading: {
    fontSize: 23,
    fontWeight: "800",
    color: "#173D35",
  },
  description: {
    color: "#788783",
    marginTop: 7,
    marginBottom: 22,
  },
  input: {
    backgroundColor: "#F5F8F7",
    borderWidth: 1,
    borderColor: "#DCE7E2",
    borderRadius: 11,
    padding: 15,
    marginBottom: 14,
    fontSize: 15,
  },
  button: {
    backgroundColor: "#0E5145",
    padding: 16,
    borderRadius: 11,
    alignItems: "center",
    marginTop: 8,
  },
  disabled: {
    opacity: 0.65,
  },
  buttonText: {
    color: "#FFFFFF",
    fontWeight: "800",
    letterSpacing: 1,
  },
  switchButton: {
    padding: 17,
    alignItems: "center",
  },
  switchText: {
    color: "#0E5145",
    fontWeight: "700",
  },
  footer: {
    textAlign: "center",
    fontSize: 10,
    color: "#9AA7A2",
    marginTop: 15,
  },
});
