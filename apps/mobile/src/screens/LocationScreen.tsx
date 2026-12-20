import React, { useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Linking,
  SafeAreaView,
  Share,
  StatusBar,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import * as Location from "expo-location";

interface LocationScreenProps {
  onBack: () => void;
}

export default function LocationScreen({ onBack }: LocationScreenProps) {
  const [loading, setLoading] = useState(false);
  const [coordinates, setCoordinates] =
    useState<Location.LocationObject | null>(null);

  const openGoogleMaps = async () => {
    if (!coordinates) return;

    const { latitude, longitude } = coordinates.coords;
    const url = `https://www.google.com/maps/search/?api=1&query=${latitude},${longitude}`;

    try {
      await Linking.openURL(url);
    } catch {
      Alert.alert("Error", "Unable to open Google Maps.");
    }
  };

  const shareLocation = async () => {
    if (!coordinates) {
      Alert.alert("Location Required", "Please retrieve your location first.");
      return;
    }

    const { latitude, longitude, accuracy } = coordinates.coords;
    const mapUrl = `https://www.google.com/maps/search/?api=1&query=${latitude},${longitude}`;

    try {
      await Share.share({
        title: "My SENTRA Emergency Location",
        message:
          `My current location shared through SENTRA:\n${mapUrl}\n\nLatitude: ${latitude}\nLongitude: ${longitude}\nAccuracy: approximately ${accuracy !== null ? Math.round(accuracy) + " metres" : "unknown"}`,
      });
    } catch {
      Alert.alert("Sharing Error", "Unable to share your location.");
    }
  };

  const getLocation = async () => {
    try {
      setLoading(true);

      const permission =
        await Location.requestForegroundPermissionsAsync();

      if (!permission.granted) {
        Alert.alert(
          "Permission Required",
          "Please allow location access in your phone settings to use this feature."
        );
        return;
      }

      const servicesEnabled = await Location.hasServicesEnabledAsync();

      if (!servicesEnabled) {
        Alert.alert(
          "GPS Disabled",
          "Please enable location services on your phone."
        );
        return;
      }

      const result = await Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.High,
      });

      setCoordinates(result);
    } catch (error) {
      Alert.alert(
        "Location Error",
        "Unable to retrieve your location. Please try again."
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <SafeAreaView style={styles.container}>
      <StatusBar barStyle="dark-content" />

      <View style={styles.header}>
        <TouchableOpacity onPress={onBack} style={styles.backButton}>
          <Text style={styles.backText}>BACK</Text>
        </TouchableOpacity>

        <Text style={styles.heading}>Live Location</Text>
      </View>

      <View style={styles.content}>
        <View style={styles.locationIcon}>
          <Text style={styles.gpsText}>GPS</Text>
        </View>

        <Text style={styles.title}>Your Current Location</Text>

        <Text style={styles.description}>
          Retrieve your current GPS coordinates using your phone.
        </Text>

        {loading ? (
          <ActivityIndicator size="large" color="#0E5145" />
        ) : coordinates ? (
          <View style={styles.resultCard}>
            <Text style={styles.label}>LATITUDE</Text>
            <Text style={styles.value}>
              {coordinates.coords.latitude.toFixed(6)}
            </Text>

            <Text style={styles.label}>LONGITUDE</Text>
            <Text style={styles.value}>
              {coordinates.coords.longitude.toFixed(6)}
            </Text>

            <Text style={styles.label}>ACCURACY</Text>
            <Text style={styles.value}>
              {coordinates.coords.accuracy !== null
                ? `Approximately ${Math.round(coordinates.coords.accuracy)} metres`
                : "Unavailable"}
            </Text>

            <Text style={styles.timestamp}>
              Location retrieved successfully.
            </Text>
          </View>
        ) : (
          <View style={styles.emptyCard}>
            <Text style={styles.emptyText}>
              Location has not been retrieved yet.
            </Text>
          </View>
        )}

        {coordinates && (
          <TouchableOpacity
            style={styles.shareButton}
            onPress={shareLocation}
          >
            <Text style={styles.shareButtonText}>SHARE MY LOCATION</Text>
          </TouchableOpacity>
        )}

        {coordinates && (
          <TouchableOpacity
            style={styles.mapButton}
            onPress={openGoogleMaps}
          >
            <Text style={styles.buttonText}>OPEN IN GOOGLE MAPS</Text>
          </TouchableOpacity>
        )}

        <TouchableOpacity
          style={styles.locationButton}
          onPress={getLocation}
          disabled={loading}
        >
          <Text style={styles.buttonText}>
            {loading ? "GETTING LOCATION..." : "GET MY LOCATION"}
          </Text>
        </TouchableOpacity>

        <Text style={styles.note}>
          Location is accessed only when you request it.
        </Text>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#F5F8F7",
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    padding: 20,
    backgroundColor: "#FFFFFF",
  },
  backButton: {
    marginRight: 18,
    padding: 8,
  },
  backText: {
    color: "#0E5145",
    fontWeight: "900",
  },
  heading: {
    fontSize: 21,
    fontWeight: "800",
    color: "#0E5145",
  },
  content: {
    flex: 1,
    alignItems: "center",
    padding: 24,
  },
  locationIcon: {
    width: 90,
    height: 90,
    borderRadius: 45,
    backgroundColor: "#E2EFEB",
    justifyContent: "center",
    alignItems: "center",
    marginTop: 35,
    marginBottom: 20,
  },
  gpsText: {
    fontSize: 25,
    fontWeight: "900",
    color: "#0E5145",
  },
  title: {
    fontSize: 22,
    fontWeight: "800",
    color: "#173D35",
  },
  description: {
    fontSize: 13,
    color: "#788783",
    textAlign: "center",
    marginTop: 10,
    marginBottom: 25,
  },
  resultCard: {
    width: "100%",
    backgroundColor: "#FFFFFF",
    padding: 20,
    borderRadius: 15,
    elevation: 2,
  },
  label: {
    fontSize: 11,
    fontWeight: "800",
    color: "#89958F",
    marginTop: 12,
  },
  value: {
    fontSize: 17,
    fontWeight: "700",
    color: "#0E5145",
    marginTop: 5,
  },
  timestamp: {
    fontSize: 11,
    color: "#20A56B",
    marginTop: 18,
  },
  emptyCard: {
    width: "100%",
    backgroundColor: "#FFFFFF",
    padding: 25,
    borderRadius: 15,
    alignItems: "center",
  },
  emptyText: {
    color: "#788783",
    textAlign: "center",
  },
  shareButton: {
    backgroundColor: "#0E5145",
    paddingVertical: 16,
    borderRadius: 12,
    width: "100%",
    alignItems: "center",
    marginTop: 20,
  },
  shareButtonText: {
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "900",
    letterSpacing: 1,
  },
  mapButton: {
    backgroundColor: "#DCECE6",
    paddingVertical: 15,
    borderRadius: 12,
    width: "100%",
    alignItems: "center",
    marginTop: 18,
  },
  locationButton: {
    backgroundColor: "#0E5145",
    paddingVertical: 17,
    paddingHorizontal: 30,
    borderRadius: 12,
    width: "100%",
    alignItems: "center",
    marginTop: 25,
  },
  buttonText: {
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "900",
    letterSpacing: 1,
  },
  note: {
    fontSize: 11,
    color: "#89958F",
    textAlign: "center",
    marginTop: 18,
  },
});
