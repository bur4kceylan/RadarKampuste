import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { Image, StyleSheet, Text, TouchableOpacity } from "react-native";
import HomeScreen from "../screens/HomeScreen";
import AddEventScreen from "../screens/AddEventScreen";
import MapScreen from "../screens/MapScreen";
import LoginScreen from "../screens/LoginScreen";
import RegisterScreen from "../screens/RegisterScreen";
import EventDetailScreen from "../screens/EventDetailScreen";
import ProfileScreen from "../screens/ProfileScreen";
import ChatScreen from "../screens/ChatScreen";
import MessagesScreen from "../screens/MessagesScreen";
import { getSession } from "../services/session";
import AppIcon from "../../assets/icon.png";

const Tab = createBottomTabNavigator();
const Stack = createNativeStackNavigator();

function HomeStack() {
  return (
    <Stack.Navigator
      screenOptions={({ navigation }) => ({
        headerStyle: { backgroundColor: "#0f172a" },
        headerTitleStyle: { color: "#f8fafc", fontWeight: "800" },
        headerTintColor: "#f8fafc",
        headerRight: () => <ProfileButton navigation={navigation} />,
      })}
    >
      <Stack.Screen
        name="Home"
        component={HomeScreen}
        options={{ title: "Etkinlikler", headerRight: () => null }}
      />
      <Stack.Screen name="EventDetail" component={EventDetailScreen} />
      <Stack.Screen
        name="Profile"
        component={ProfileScreen}
        options={{ title: "Profil", headerRight: () => null }}
      />
      <Stack.Screen
        name="Messages"
        component={MessagesScreen}
        options={{ title: "Mesajlar", headerRight: () => null }}
      />
      <Stack.Screen name="Chat" component={ChatScreen} options={{ title: "Mesajlar" }} />
    </Stack.Navigator>
  );
}

function MainTabs() {
  return (
    <Tab.Navigator
      screenOptions={{
        headerTitleAlign: "center",
        tabBarLabelStyle: { fontSize: 12 },
        headerStyle: { backgroundColor: "#0f172a" },
        headerTitleStyle: { color: "#f8fafc", fontWeight: "800" },
        headerTintColor: "#f8fafc",
      }}
    >
      <Tab.Screen name="HomeTab" component={HomeStack} options={{ headerShown: false }} />
      <Tab.Screen
        name="Add"
        component={AddEventScreen}
        options={({ navigation }) => ({
          title: "Etkinlik Ekle",
          headerRight: () => <ProfileButton navigation={navigation} />,
        })}
      />
      <Tab.Screen
        name="Map"
        component={MapScreen}
        options={({ navigation }) => ({
          title: "Harita",
          headerRight: () => <ProfileButton navigation={navigation} />,
        })}
      />
    </Tab.Navigator>
  );
}

export default function AppNavigator({ isAuthed }) {
  return (
    <Stack.Navigator
      screenOptions={{ headerShown: false }}
      initialRouteName={isAuthed ? "MainTabs" : "Login"}
    >
      <Stack.Screen name="Login" component={LoginScreen} />
      <Stack.Screen name="Register" component={RegisterScreen} />
      <Stack.Screen name="MainTabs" component={MainTabs} />
    </Stack.Navigator>
  );
}

function ProfileButton({ navigation }) {
  const avatar = getSession()?.avatar;
  return (
    <TouchableOpacity style={styles.profileButton} onPress={() => navigation.navigate("Profile")}>
      {avatar ? (
        <Image source={{ uri: avatar }} style={styles.profileImage} />
      ) : (
        <Image source={AppIcon} style={styles.profileImage} />
      )}
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  profileButton: {
    width: 34,
    height: 34,
    borderRadius: 10,
    overflow: "hidden",
    marginRight: 12,
    borderWidth: 1,
    borderColor: "rgba(148, 163, 184, 0.35)",
    backgroundColor: "#0b1224",
  },
  profileImage: {
    width: "100%",
    height: "100%",
  },
});
