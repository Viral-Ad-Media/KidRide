import { Ride, RideStatus, SafetyAlert } from '../types';
import { ApiError, RideScope, apiRequest as baseRequest, getStoredToken, mapRide } from './api';

// Admin screens load larger lists and documents; allow more time than the default.
const apiRequest = <T>(path: string, options: Parameters<typeof baseRequest>[1] = {}) => baseRequest<T>(path, { timeoutMs: 60000, ...options });

export type ApplicationStatus = 'pending' | 'approved' | 'rejected';

export interface DriverApplicationVehicle {
  make?: string;
  model?: string;
  color?: string;
  plate?: string;
  plateState?: string;
  year?: string | number;
  vin?: string;
  /** Worked out by the API from the free US VIN database when the application arrived. */
  vinCheck?: {
    status: 'matched' | 'mismatch' | 'unknown' | 'unavailable';
    mismatches?: ('make' | 'model' | 'year')[];
    decoded?: { make: string; model: string; year: string; bodyClass?: string; doors?: number | null };
  };
}

export interface DriverApplicationSummary {
  id: string;
  name: string;
  email: string;
  phone: string;
  vehicle?: DriverApplicationVehicle;
  driverApplicationStatus: ApplicationStatus | string;
  submittedAt: string | null;
}

export type DocumentKey = 'license' | 'insurance' | 'registration' | 'photo_front' | 'photo_left' | 'photo_right' | 'car_front' | 'car_back' | 'car_side' | 'car_plate';

export const DOCUMENT_LABELS: Record<DocumentKey, string> = {
  license: "Driver's license",
  insurance: 'Insurance',
  registration: 'Vehicle registration',
  photo_front: 'Photo (front)',
  photo_left: 'Photo (left)',
  photo_right: 'Photo (right)',
  car_front: 'Car (front)',
  car_back: 'Car (back)',
  car_side: 'Car (side)',
  car_plate: 'Licence plate'
};

/** An admin's decision on one document: accepted, or to be uploaded again (with a note for the driver). */
export interface DocumentReview { status: 'approved' | 'reupload'; note: string | null }

export interface AutoReviewStep {
  key: string;
  label: string;
  status: 'passed' | 'waiting' | 'failed' | 'needs_admin' | 'on_hold';
  note?: string | null;
}
export interface AutoReview {
  decision: 'waiting' | 'needs_admin' | 'ready' | 'approved';
  checkedAt: string;
  enabled: boolean;
  steps: AutoReviewStep[];
  note?: string;
}

export interface DriverApplicationDetail {
  documents: Partial<Record<DocumentKey, string | null>>;
  submittedAt: string | null;
  reviews: Partial<Record<DocumentKey, DocumentReview>>;
  autoReview: AutoReview | null;
}

export interface AdminRide extends Ride {
  childName?: string;
  parentName?: string;
  parentEmail?: string;
  createdAt?: string;
}

const requireToken = (): string => {
  const token = getStoredToken();
  if (!token) {
    throw new ApiError('You are signed out. Please log in again.', 401, null);
  }
  return token;
};

const str = (value: unknown): string => (typeof value === 'string' ? value : value == null ? '' : String(value));

const mapApplication = (raw: unknown): DriverApplicationSummary => {
  const app = (raw || {}) as Record<string, unknown>;
  const vehicle = app.vehicle && typeof app.vehicle === 'object' ? (app.vehicle as DriverApplicationVehicle) : undefined;
  return {
    id: str(app.id || app._id),
    name: str(app.name) || 'Unnamed applicant',
    email: str(app.email),
    phone: str(app.phone),
    vehicle,
    driverApplicationStatus: str(app.driverApplicationStatus) || 'pending',
    submittedAt: app.submittedAt ? str(app.submittedAt) : null
  };
};

const unwrapArray = (response: unknown, key: string): unknown[] => {
  if (Array.isArray(response)) return response;
  if (response && typeof response === 'object') {
    const nested = (response as Record<string, unknown>)[key];
    if (Array.isArray(nested)) return nested;
  }
  return [];
};

export const fetchDriverApplications = async (status: ApplicationStatus): Promise<DriverApplicationSummary[]> => {
  const response = await apiRequest<unknown>(`/users/driver-applications?status=${encodeURIComponent(status)}`, {
    token: requireToken()
  });
  return unwrapArray(response, 'applications').map(mapApplication);
};

export const fetchDriverApplicationDetail = async (id: string): Promise<DriverApplicationDetail> => {
  const response = await apiRequest<Record<string, unknown>>(`/users/driver-applications/${encodeURIComponent(id)}`, {
    token: requireToken()
  });
  const documents = (response?.documents && typeof response.documents === 'object'
    ? response.documents
    : {}) as DriverApplicationDetail['documents'];
  return {
    documents,
    submittedAt: response?.submittedAt ? str(response.submittedAt) : null,
    reviews: (response?.reviews && typeof response.reviews === 'object' ? response.reviews : {}) as DriverApplicationDetail['reviews'],
    autoReview: (response?.autoReview && typeof response.autoReview === 'object' ? response.autoReview : null) as AutoReview | null
  };
};

/** Runs the automatic checks again now and returns the result. */
export const runAutoReview = (id: string) => apiRequest<AutoReview>(`/users/driver-applications/${encodeURIComponent(id)}/auto-review`, { method: 'POST', token: requireToken() });

export const reviewDocument = async (id: string, kind: DocumentKey, status: 'approved' | 'reupload' | 'clear', note?: string) => {
  const response = await apiRequest<{ reviews?: DriverApplicationDetail['reviews'] }>(`/users/driver-applications/${encodeURIComponent(id)}/documents/${kind}`, {
    method: 'PUT', token: requireToken(), body: { status, note }
  });
  return response?.reviews || {};
};

export const reviewDriverApplication = async (
  id: string,
  status: 'approved' | 'rejected',
  submittedAt: string | null,
  reason?: string
): Promise<unknown> => apiRequest(`/users/driver-applications/${encodeURIComponent(id)}/review`, {
  method: 'PUT',
  token: requireToken(),
  body: { status, submittedAt, reason }
});

// --- Live map ---

export interface LiveDriver {
  id: string;
  name: string;
  phone: string | null;
  vehicle: string | null;
  plate: string | null;
  plateState?: string | null;
  lat: number;
  lng: number;
  heading: number | null;
  updatedAt: string;
  status: 'free' | 'on_ride';
  rideId: string | null;
}

export interface LiveRide {
  id: string;
  status: string;
  dispatchState: 'targeted' | 'open';
  pickup: string;
  dropoff: string;
  pickupCoords: { lat: number; lng: number } | null;
  dropoffCoords: { lat: number; lng: number } | null;
  driverId: string | null;
  driverName: string | null;
  safetyAlert: SafetyAlert | null;
  safetyAlertAt: string | null;
  createdAt: string;
}

export interface LiveMapSnapshot {
  generatedAt: string;
  counts: { online: number; onRide: number; ridesInProgress: number; searching: number; alerts: number };
  drivers: LiveDriver[];
  rides: LiveRide[];
}

export const fetchLiveMap = () => apiRequest<LiveMapSnapshot>('/admin/live-map', { token: requireToken(), timeoutMs: 20000 });

// --- Admin user management ---

export interface RatingSummary {
  count: number;
  average: number | null;
}

export interface ManagedUser {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  joinedAt: string;
  isBlocked: boolean;
  blockedReason: string | null;
  blockedAt: string | null;
  // Drivers
  vehicle?: DriverApplicationVehicle;
  isVerifiedDriver?: boolean;
  driverApplicationStatus?: ApplicationStatus | 'none';
  submittedAt?: string | null;
  reviewedAt?: string | null;
  reviewNote?: string | null;
  completedRides?: number;
  rating?: RatingSummary;
  isOnline?: boolean;
  lastOnlineAt?: string | null;
  // Parents
  children?: number;
  rides?: number;
}

export interface ManagedUserPage {
  users: ManagedUser[];
  total: number;
  page: number;
  pageSize: number;
  /** Drivers only: how many sent a heartbeat in the last 2 minutes. */
  onlineCount?: number;
}

export const fetchManagedUsers = async (role: 'driver' | 'parent', { search = '', page = 1, pageSize = 25 } = {}): Promise<ManagedUserPage> => {
  const params = new URLSearchParams({ role, page: String(page), pageSize: String(pageSize) });
  if (search.trim()) params.set('search', search.trim());
  return apiRequest<ManagedUserPage>(`/users?${params.toString()}`, { token: requireToken() });
};

export const blockUser = (id: string, reason: string) => apiRequest(`/users/${encodeURIComponent(id)}/block`, { method: 'PUT', token: requireToken(), body: { reason } });
export const unblockUser = (id: string) => apiRequest(`/users/${encodeURIComponent(id)}/unblock`, { method: 'PUT', token: requireToken() });
export const revokeDriverApproval = (id: string, reason: string) => apiRequest(`/users/driver-applications/${encodeURIComponent(id)}/revoke`, { method: 'PUT', token: requireToken(), body: { reason } });

const mapAdminRide = (raw: unknown): AdminRide => {
  const base = mapRide(raw);
  const ride = (raw || {}) as Record<string, unknown>;
  const child = ride.child && typeof ride.child === 'object' ? (ride.child as Record<string, unknown>) : undefined;
  const parent = ride.parent && typeof ride.parent === 'object' ? (ride.parent as Record<string, unknown>) : undefined;
  return {
    ...base,
    childName: child ? str(child.name) || undefined : undefined,
    parentName: parent ? str(parent.name) || undefined : undefined,
    parentEmail: parent ? str(parent.email) || undefined : undefined,
    createdAt: ride.createdAt ? str(ride.createdAt) : undefined
  };
};

export const fetchAdminRides = async (scope: RideScope, limit = 100): Promise<AdminRide[]> => {
  const safeLimit = Math.min(Math.max(1, limit), 100);
  const response = await apiRequest<unknown>(`/rides?scope=${scope}&limit=${safeLimit}`, { token: requireToken() });
  return unwrapArray(response, 'rides').map(mapAdminRide);
};

export const resolveRideIncidents = (id: string) => apiRequest(`/rides/${encodeURIComponent(id)}/incidents/resolve`, { method: 'PUT', token: requireToken() });

export interface RideIncident {
  id: string;
  kind: SafetyAlert;
  reporterRole: 'parent' | 'driver' | 'admin' | 'system' | null;
  location: { latitude: number; longitude: number } | null;
  details: Record<string, unknown>;
  createdAt: string;
  resolvedAt: string | null;
}
export const fetchRideIncidents = async (id: string) => (await apiRequest<{ incidents: RideIncident[] }>(`/rides/${encodeURIComponent(id)}/incidents`, { token: requireToken() })).incidents;

export const adminCancelRide = async (id: string): Promise<unknown> => apiRequest(`/rides/${encodeURIComponent(id)}/cancel`, {
  method: 'PUT',
  token: requireToken()
});

export const adminOverrideRideStatus = async (id: string, status: RideStatus): Promise<unknown> => apiRequest(
  `/rides/${encodeURIComponent(id)}/status`,
  { method: 'PUT', token: requireToken(), body: { status } }
);

export const TERMINAL_RIDE_STATUSES: RideStatus[] = [RideStatus.COMPLETED, RideStatus.CANCELLED];

export const errorMessage = (error: unknown, fallback = 'Something went wrong.'): string => {
  if (error instanceof ApiError) return error.message;
  if (error instanceof Error && error.message) return error.message;
  return fallback;
};
