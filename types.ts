export enum UserRole {
  PARENT = 'parent',
  DRIVER = 'driver',
  ADMIN = 'admin'
}

export enum RideStatus {
  REQUESTED = 'requested',
  SEARCHING_DRIVER = 'searching_driver',
  DRIVER_ASSIGNED = 'driver_assigned',
  DRIVER_ARRIVED = 'driver_arrived_at_pickup',
  IN_PROGRESS = 'child_picked_up',
  COMPLETED = 'completed',
  CANCELLED = 'cancelled'
}

export enum ServiceType {
  PICKUP = 'pickup_only',
  DROPOFF = 'dropoff_only',
  BOTH = 'pickup_and_dropoff',
  STAY = 'stay_with_child_and_dropoff'
}

export interface Child {
  id: string;
  name: string;
  age: number;
  photoUrl?: string;
  notes?: string;
}

export interface VehicleDetails {
  make?: string;
  model?: string;
  year?: string;
  color?: string;
  plate?: string;
  /** Vehicle identification number, 17 characters. */
  vin?: string;
}

export interface User {
  id: string;
  name: string;
  role: UserRole;
  email: string;
  isVerifiedDriver?: boolean;
  isParentDriver?: boolean; // Can offer carpools
  photoUrl?: string;
  phone?: string;
  vehicle?: VehicleDetails;
  driverApplicationStatus?: 'none' | 'pending' | 'approved' | 'rejected';
  children?: Child[];
  /** Email on ride updates (on by default). */
  notifyEmail?: boolean;
}

export interface AppNotification {
  id: string;
  rideId: string | null;
  kind: string;
  title: string;
  body: string;
  readAt: string | null;
  createdAt: string;
}

export interface AssignedDriver {
  id: string;
  name: string;
  photoUrl?: string;
  phone?: string;
  isVerifiedDriver?: boolean;
  vehicle?: VehicleDetails;
}

export interface Driver {
  id: string;
  name: string;
  photoUrl: string;
  vehicle: VehicleDetails;
  rating: number;
  isVerified: boolean;
  isGoldVerified?: boolean; // Top tier
  isTeamParent?: boolean; // Parent driver
}

export interface DriverLocation {
  latitude: number;
  longitude: number;
  accuracy?: number | null;
  /** Degrees clockwise from north, when the device reports it. */
  heading?: number | null;
  /** Metres per second, when the device reports it. */
  speed?: number | null;
  recordedAt: string;
}

export interface PlaceCoords {
  lat: number;
  lng: number;
}

export interface RideRating {
  stars: number;
  tags?: string[];
  comment?: string | null;
}

export type ScheduleState = 'scheduled' | 'dispatching' | 'assigned' | 'needs_attention';
export const SCHEDULE_STATES: ScheduleState[] = ['scheduled', 'dispatching', 'assigned', 'needs_attention'];

export interface FareLine { key: string; label: string; amount: number }
/** The fare quoted at booking: distance and time from the route, plus each charge. */
export interface FareBreakdown {
  total: number;
  lines: FareLine[];
  miles: number;
  minutes: number;
  stayMinutes?: number;
  /** Extra stops priced into the route. */
  stopCount?: number;
  /** 'routes' from Google driving directions; 'estimate' from straight-line distance. */
  distanceSource: 'routes' | 'estimate' | 'none';
}

/** A ride's card payment, once card payments are switched on. */
export interface RidePayment {
  status: 'none' | 'authorized' | 'requires_action' | 'processing' | 'succeeded' | 'failed' | 'canceled';
  amountHeld: number;
  amountCharged: number;
  amountRefunded: number;
  currency: string;
  error: string | null;
  payoutStatus: 'none' | 'pending' | 'paid' | 'failed';
  payoutAmount: number;
}

/** Most extra stops one ride can have between pickup and drop-off. */
export const MAX_STOPS = 3;
/** An extra stop between pickup and drop-off; childIds get out there. */
export interface RideStop {
  index: number;
  address: string;
  coords: PlaceCoords | null;
  note?: string | null;
  childIds: string[];
  /** pending: still to come; arrived: driver waiting there; done: finished. */
  status: 'pending' | 'arrived' | 'done';
  arrivedAt?: string | null;
  completedAt?: string | null;
}
/** A stop as the parent enters it while booking. */
export interface StopDraft { address: string; coords: PlaceCoords | null; childIds: string[] }

export interface Ride {
  /** Parents and admins: the card payment, when payments are on. */
  payment?: RidePayment | null;
  currency?: string;
  /** Extra stops in driving order (empty for a direct ride). */
  stops?: RideStop[];
  /** Booking only: the stops to send with the request. */
  stopDrafts?: StopDraft[];
  /** Null for rides booked before distance pricing. */
  fare?: FareBreakdown | null;
  /** The driver's share of the fare. */
  driverEarnings?: number;
  cancellationFee?: number;
  /** Booking only: the signed quote the server issued for this trip. */
  quoteToken?: string;
  stayMinutes?: number;
  driverLocation?: DriverLocation;
  /** 'targeted' while offered to the nearest drivers one at a time; 'open' when any driver may take it. */
  dispatchState?: 'targeted' | 'open';
  /** Booked for later (pickupTime is then the scheduled pickup). */
  isScheduled?: boolean;
  /** Part of a repeating weekly booking (ride_series id) and the day it covers. */
  seriesId?: string | null;
  seriesDate?: string | null;
  /** Rides for later: not yet offered to drivers, being offered, accepted, or no driver 5 min before pickup. */
  scheduleState?: ScheduleState | null;
  /** Driver view: when the offer made to this driver runs out. */
  offerExpiresAt?: string | null;
  /** Parent view while searching: online drivers near the pickup. */
  nearbyDrivers?: number | null;
  /** The parent's rating of this ride, when they have rated it. */
  rating?: RideRating | null;
  /** Completed, not yet rated by this user and still inside the rating window. */
  canRate?: boolean;
  id: string;
  /** The first child; childIds lists every child in the car (one trip code covers them all). */
  childId: string;
  childIds?: string[];
  /** First names of the children on the ride, in booking order (not shown on offers). */
  children?: RideChild[];
  /** Offers: how many children (seats) the ride needs. */
  childCount?: number;
  driverId?: string;
  driver?: AssignedDriver;
  pickupLocation: string;
  dropoffLocation: string;
  /** Set when the address was picked from Google Places suggestions. */
  pickupCoords?: PlaceCoords | null;
  dropoffCoords?: PlaceCoords | null;
  pickupTime: string;
  status: RideStatus;
  price: number;
  /** Empty for the assigned driver: they ask for it at the pickup and enter it. */
  tripCode: string;
  safeWord: string;
  serviceType: ServiceType;
  /** When the driver marked arrival at the pickup (starts the no-show wait). */
  arrivedAt?: string | null;
  tripCodeVerified?: boolean;
  tripCodeAttempts?: number;
  /** The most serious open safety incident on the ride. */
  safetyAlert?: SafetyAlert | null;
  safetyAlertAt?: string | null;
  cancelReason?: 'no_show' | null;
}

export interface RideChild { id: string; name: string; age?: number | null }

/** Children in one ride: the first rides on the base fare, each extra adds the extra-child fee. */
export const MAX_CHILDREN_PER_RIDE = 4;

export type SafetyAlert = 'sos' | 'trip_code' | 'off_route' | 'stalled' | 'overshoot' | 'frequent_stops' | 'gps_jump';

export interface CarpoolOffer {
  id: string;
  parentId: string;
  parentName: string;
  parentPhoto: string;
  eventName: string;
  fromLocation: string;
  toLocation: string;
  departureTime: string;
  seatsAvailable: number;
  pricePerSeat: number;
  isTeamParent: boolean;
}
