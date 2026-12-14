import React from 'react';
import { NavigationContainer, DefaultTheme } from '@react-navigation/native';
import { createNativeStackNavigator } from '@react-navigation/native-stack';
import { createBottomTabNavigator } from '@react-navigation/bottom-tabs';
import { colors } from './theme';
import { TabBar } from './components/TabBar';
import type { Stream } from './types';
import HomeScreen from './screens/HomeScreen';
import ScannerScreen from './screens/ScannerScreen';
import BreakdownScreen from './screens/BreakdownScreen';
import GuideScreen from './screens/GuideScreen';
import ExploreScreen from './screens/ExploreScreen';
import BasketScreen from './screens/BasketScreen';
import RouteScreen from './screens/RouteScreen';
import JourneyScreen from './screens/JourneyScreen';
import CompostHomeScreen from './screens/CompostHomeScreen';
import CompostQuizScreen from './screens/CompostQuizScreen';
import CompostPlanScreen from './screens/CompostPlanScreen';
import CommunityScreen from './screens/CommunityScreen';
import LibraryScreen from './screens/LibraryScreen';
import SearchScreen from './screens/SearchScreen';
import CompostTrackerScreen from './screens/CompostTrackerScreen';

export type TabParams = { Home: undefined; Explore: { stream?: Stream } | undefined; Compost: undefined; Community: undefined };
export type RootParams = {
  Tabs: { screen?: keyof TabParams; params?: TabParams[keyof TabParams] } | undefined;
  Scanner: undefined;
  Breakdown: { productId: string };
  Guide: { productId: string };
  Basket: undefined;
  Route: undefined;
  Journey: undefined;
  CompostQuiz: undefined;
  CompostPlan: undefined;
  CompostTracker: undefined;
  Library: undefined;
  Search: { q?: string } | undefined;
};

const Tab = createBottomTabNavigator<TabParams>();
const Stack = createNativeStackNavigator<RootParams>();

function Tabs() {
  return (
    <Tab.Navigator tabBar={(p) => <TabBar {...p} />} screenOptions={{ headerShown: false }}>
      <Tab.Screen name="Home" component={HomeScreen} />
      <Tab.Screen name="Explore" component={ExploreScreen} />
      <Tab.Screen name="Compost" component={CompostHomeScreen} />
      <Tab.Screen name="Community" component={CommunityScreen} />
    </Tab.Navigator>
  );
}

const theme = { ...DefaultTheme, colors: { ...DefaultTheme.colors, background: colors.ivory, primary: colors.forest, card: colors.ivory, text: colors.ink, border: colors.line } };

export function Navigation() {
  return (
    <NavigationContainer theme={theme}>
      <Stack.Navigator screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.ivory } }}>
        <Stack.Screen name="Tabs" component={Tabs} />
        <Stack.Screen name="Scanner" component={ScannerScreen} options={{ presentation: 'fullScreenModal' }} />
        <Stack.Screen name="Breakdown" component={BreakdownScreen} />
        <Stack.Screen name="Guide" component={GuideScreen} />
        <Stack.Screen name="Basket" component={BasketScreen} />
        <Stack.Screen name="Route" component={RouteScreen} />
        <Stack.Screen name="Journey" component={JourneyScreen} />
        <Stack.Screen name="CompostQuiz" component={CompostQuizScreen} />
        <Stack.Screen name="CompostPlan" component={CompostPlanScreen} />
        <Stack.Screen name="CompostTracker" component={CompostTrackerScreen} />
        <Stack.Screen name="Library" component={LibraryScreen} />
        <Stack.Screen name="Search" component={SearchScreen} />
      </Stack.Navigator>
    </NavigationContainer>
  );
}
