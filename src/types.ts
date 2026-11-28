export type ActiveTab = 'overview' | 'routines' | 'indoor' | 'advisor';

export interface UserProfile {
  id?: number;
  uid?: string;
  email?: string;
  displayName?: string | null;
  locationName: string;
  latitude: number | null;
  longitude: number | null;
  householdSize: number;
  commuteMode: string;
  homeHeating: string;
  sensitivities: string;
}

export interface RoutineItem {
  id: number;
  locationName: string;
  category: 'routine' | 'indoor_hack' | 'alternative';
  title: string;
  description: string;
  directImpact: string;
  pm25SavedUg: number;
  co2SavedKg: number;
  timeWindow: string;
  completed: boolean;
}

export interface ImpactLog {
  id: number;
  actionTitle: string;
  replacedHabit: string;
  category: string;
  pm25AvoidedUg: number;
  co2AvoidedKg: number;
  impactExplanation: string;
  loggedDate: string;
}

export interface GroundingLink {
  title: string;
  uri: string;
  snippet?: string;
}

export interface ChatMessage {
  id: number | string;
  role: 'user' | 'model';
  content: string;
  groundingLinks?: GroundingLink[];
  createdAt?: string;
}

export interface ChoiceComparison {
  actionTitle: string;
  replacedHabit: string;
  category: 'commute' | 'heating' | 'indoor' | 'community';
  pm25AvoidedUg: number;
  co2AvoidedKg: number;
  impactExplanation: string;
  practicalSteps: string[];
}
